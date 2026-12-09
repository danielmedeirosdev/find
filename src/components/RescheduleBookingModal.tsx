import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { userFacingError } from '../lib/userFacingError'
import { buildReschedulePayload, isSameSlot, slotLabel, type RescheduleSelection } from '../lib/reschedule'
import { customerLabel } from '../lib/format'
import type { BookingWithDetails } from '../lib/types'
import { BookingSchedulePicker } from './BookingSchedulePicker'
import { Modal } from './Modal'

interface Props {
  booking: BookingWithDetails
  shopId: string
  professionals: { id: string; name: string }[]
  onClose: () => void
  /** Recebe a mensagem de confirmação já em português. */
  onRescheduled: (message: string) => void
}

/** Muda só a data e o horário do mesmo atendimento, sem falta e sem perder dados. */
export function RescheduleBookingModal({ booking, shopId, professionals, onClose, onRescheduled }: Props) {
  const [selection, setSelection] = useState<RescheduleSelection>({ professionalId: booking.barber_id, date: '', time: '' })
  const [valid, setValid] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const serviceIds = (booking.booking_services || []).map((item) => item.service_id)
  const petNames = (booking.booking_pets || []).map((row) => row.pets?.name).filter(Boolean).join(', ') || booking.pets?.name
  const changed = !!selection.date && !!selection.time && !isSameSlot(booking, selection)
  const currentProfessional = professionals.find((item) => item.id === booking.barber_id)?.name
  const nextProfessional = professionals.find((item) => item.id === selection.professionalId)?.name

  const save = async () => {
    if (saving) return
    setError('')
    let payload
    try {
      payload = buildReschedulePayload(booking, selection)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Escolha a nova data e o horário.')
      return
    }
    if (!valid) {
      setError('Esse horário não está mais livre. Escolha outro.')
      return
    }
    setSaving(true)
    const { error: rpcError } = await supabase.rpc('edit_booking_reservation', payload)
    setSaving(false)
    if (rpcError) {
      setError(userFacingError(rpcError, 'Não foi possível remarcar. Confira o horário e tente de novo.'))
      return
    }
    onRescheduled(`Atendimento remarcado para ${slotLabel(payload.p_date, payload.p_time)}.`)
  }

  return (
    <Modal label="Remarcar atendimento" onClose={onClose} busy={saving} className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-4">
      <div data-testid="reschedule-modal" className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-brass/25 bg-charcoal-dark p-5 shadow-2xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-white">Remarcar atendimento</h3>
            <p className="mt-1 text-sm text-charcoal-muted">
              {customerLabel({ name: booking.shop_customers?.name ?? booking.client_name, phone: booking.client_phone })}
              {petNames ? ` · ${petNames}` : ''}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="min-h-11 rounded-lg px-3 text-sm text-charcoal-muted">Fechar</button>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-charcoal p-3 text-sm">
          <p className="text-charcoal-muted">Horário atual</p>
          <p className="mt-0.5 font-medium text-white">{slotLabel(booking.date, booking.time)}{currentProfessional ? ` · ${currentProfessional}` : ''}</p>
        </div>

        <div className="mt-5">
          <BookingSchedulePicker
            shopId={shopId}
            professionals={professionals}
            serviceIds={serviceIds}
            duration={booking.duration_minutes || 30}
            value={selection}
            onChange={setSelection}
            onValidityChange={setValid}
            excludeBooking={{ professionalId: booking.barber_id, date: booking.date, time: booking.time }}
            tone="dark"
            dateFirst
          />
        </div>

        {changed && valid ? (
          <div role="status" className="mt-5 rounded-xl border border-brass/30 bg-brass/10 p-3 text-sm">
            <p className="text-brass-light">Novo horário</p>
            <p className="mt-0.5 font-semibold text-white">{slotLabel(selection.date, selection.time)}{nextProfessional ? ` · ${nextProfessional}` : ''}</p>
          </div>
        ) : null}

        <p className="mt-4 text-xs leading-5 text-charcoal-muted">
          Cliente, pet, serviços, valor, pacote e observações continuam iguais. Não conta como falta.
        </p>

        {error ? <p role="alert" className="mt-3 text-sm text-red-400">{error}</p> : null}

        <button
          type="button"
          onClick={() => void save()}
          disabled={saving || !changed || !valid}
          className="mt-5 min-h-12 w-full rounded-xl bg-brass px-4 py-3 text-center font-semibold text-charcoal disabled:opacity-50"
        >
          {saving ? 'Remarcando...' : 'Confirmar remarcação'}
        </button>
      </div>
    </Modal>
  )
}
