import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { formatDate, formatTime } from '../lib/format'
import { getShopClosureForDate, localDateIso } from '../lib/booking'
import { userFacingError } from '../lib/userFacingError'
import { AppIcon } from './AppIcon'
import { InlineError } from './EmptyState'
import type { ShopClosure, ShopExtraOpening } from '../lib/types'

interface Props {
  shopId: string
}

const ACTIVE_BOOKING_STATUSES = ['scheduled', 'confirmed', 'in_progress', 'awaiting_payment']

/** Abre uma data avulsa fora da escala semanal, para toda a equipe. */
export function ShopExtraOpenings({ shopId }: Props) {
  const today = localDateIso()
  const [items, setItems] = useState<ShopExtraOpening[]>([])
  const [opensOn, setOpensOn] = useState('')
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('18:00')
  const [label, setLabel] = useState('Dia extra')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from('shop_extra_openings')
      .select('id, shop_id, opens_on, start_time, end_time, label, created_at')
      .eq('shop_id', shopId)
      .gte('opens_on', today)
      .order('opens_on')

    if (loadError) {
      setError(userFacingError(loadError, 'Não foi possível carregar os dias extras.'))
      return
    }
    setItems((data as ShopExtraOpening[]) || [])
  }, [shopId, today])

  useEffect(() => {
    load()
  }, [load])

  const save = async () => {
    setError('')
    setNotice('')
    const cleanLabel = label.trim() || 'Dia extra'
    if (!opensOn || !startTime || !endTime) {
      setError('Informe a data e o horário do dia extra.')
      return
    }
    if (opensOn < today) {
      setError('Escolha uma data a partir de hoje.')
      return
    }
    if (endTime <= startTime) {
      setError('O horário de término precisa ser depois do início.')
      return
    }
    if (cleanLabel.length > 120) {
      setError('O motivo deve ter no máximo 120 caracteres.')
      return
    }
    if (items.some((item) => item.opens_on === opensOn)) {
      setError('Já existe um dia extra nessa data. Remova o atual para mudar o horário.')
      return
    }

    setSaving(true)
    const { data: closures, error: closureError } = await supabase
      .from('shop_closures')
      .select('id, shop_id, starts_on, ends_on, label')
      .eq('shop_id', shopId)
      .lte('starts_on', opensOn)
      .gte('ends_on', opensOn)
    if (closureError) {
      setSaving(false)
      setError(userFacingError(closureError, 'Não foi possível conferir os fechamentos.'))
      return
    }
    const closure = getShopClosureForDate((closures as ShopClosure[]) || [], opensOn)
    if (closure) {
      setSaving(false)
      setError(`Essa data está marcada como fechada (${closure.label}). Reabra o fechamento antes de criar o dia extra.`)
      return
    }

    const { error: insertError } = await supabase.from('shop_extra_openings').insert({
      shop_id: shopId,
      opens_on: opensOn,
      start_time: startTime,
      end_time: endTime,
      label: cleanLabel,
    })
    setSaving(false)

    if (insertError) {
      setError(
        /duplicate|unique/i.test(insertError.message)
          ? 'Já existe um dia extra nessa data.'
          : userFacingError(insertError, 'Não foi possível salvar o dia extra.'),
      )
      return
    }

    setNotice(`Dia extra salvo. Os clientes já podem agendar em ${formatDate(opensOn)}, das ${startTime} às ${endTime}.`)
    setOpensOn('')
    await load()
  }

  const remove = async (item: ShopExtraOpening) => {
    if (!confirm(`Remover o dia extra de ${formatDate(item.opens_on)}?`)) return
    setError('')
    setNotice('')
    const [{ error: deleteError }, { count: existingBookings }] = await Promise.all([
      supabase.from('shop_extra_openings').delete().eq('id', item.id),
      supabase
        .from('bookings')
        .select('id', { count: 'exact', head: true })
        .eq('shop_id', shopId)
        .is('archived_at', null)
        .eq('date', item.opens_on)
        .in('status', ACTIVE_BOOKING_STATUSES),
    ])
    if (deleteError) {
      setError(userFacingError(deleteError, 'Não foi possível remover o dia extra.'))
      return
    }
    setNotice(
      existingBookings
        ? `Dia extra removido. Existem ${existingBookings} agendamento(s) nessa data; eles não foram cancelados automaticamente.`
        : 'Dia extra removido. Essa data não aceita mais novos agendamentos fora da escala.',
    )
    await load()
  }

  const inputClass = 'mt-1.5 min-h-11 w-full rounded-xl border border-charcoal-light bg-charcoal px-3 text-sm text-white outline-none placeholder:text-charcoal-muted/60 focus:border-brass'

  return (
    <section data-testid="shop-extra-openings" className="rounded-2xl border border-brass/25 bg-brass/5 p-4 sm:p-5">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brass/10 text-brass">
            <AppIcon name="agenda" size={20} />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brass">Estabelecimento</p>
            <h3 className="mt-1 text-lg font-semibold text-white">Dias extras</h3>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-charcoal-muted">Abra uma data fora da escala semanal. O horário vale para toda a equipe nesse dia.</p>
          </div>
        </div>
        <span className="rounded-full bg-brass/10 px-3 py-1 text-xs text-brass">
          {items.length} {items.length === 1 ? 'dia extra' : 'dias extras'}
        </span>
      </div>

      {error ? <div className="mb-4"><InlineError message={error} /></div> : null}
      {notice ? (
        <p role="status" className="mb-4 rounded-xl border border-brass/20 bg-charcoal/40 px-4 py-3 text-sm leading-6 text-brass-light">
          {notice}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <label className="text-xs font-medium text-charcoal-muted lg:col-span-3">
          Motivo
          <input value={label} maxLength={120} onChange={(event) => setLabel(event.target.value)} placeholder="Ex: Véspera de Natal" className={inputClass} />
        </label>
        <label className="text-xs font-medium text-charcoal-muted lg:col-span-3">
          Data
          <input type="date" min={today} value={opensOn} onChange={(event) => setOpensOn(event.target.value)} className={inputClass} />
        </label>
        <label className="text-xs font-medium text-charcoal-muted lg:col-span-2">
          Abre às
          <input type="time" step={900} value={startTime} onChange={(event) => setStartTime(event.target.value)} className={inputClass} />
        </label>
        <label className="text-xs font-medium text-charcoal-muted lg:col-span-2">
          Fecha às
          <input type="time" step={900} value={endTime} onChange={(event) => setEndTime(event.target.value)} className={inputClass} />
        </label>
        <div className="flex items-end sm:col-span-2 lg:col-span-2">
          <button type="button" onClick={save} disabled={saving} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brass px-4 text-sm font-semibold text-charcoal transition hover:brightness-110 disabled:opacity-50">
            <AppIcon name="check" size={17} />
            {saving ? 'Salvando...' : 'Abrir dia'}
          </button>
        </div>
      </div>

      {items.length ? (
        <div className="mt-5 grid gap-2 md:grid-cols-2">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-charcoal-light/80 bg-charcoal/60 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">{item.label}</p>
                <p className="text-xs leading-5 text-charcoal-muted">
                  {formatDate(item.opens_on)} · {formatTime(item.start_time)} às {formatTime(item.end_time)}
                </p>
              </div>
              <button type="button" onClick={() => remove(item)} className="shrink-0 rounded-lg px-3 py-2 text-xs text-red-300 transition hover:bg-red-400/10">Remover</button>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  )
}
