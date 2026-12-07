import { customerLabel } from '../../../lib/format'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../../lib/supabase'
import { deleteShopMedia, uploadShopMedia } from '../../../lib/media'
import { petSizeLabel } from '../../../lib/pet'
import { formatPhone, whatsappUrl, bookingStatusLabel } from '../../../lib/format'
import { DefaultAvatar, ImageDropzone, ProgressBar, Toast } from '../../../components/MediaUI'
import { EmptyState, InlineError, LoadingBlock } from '../../../components/EmptyState'
import { FieldLabel } from '../../../components/FormHints'
import { PET_SIZES, type BookingWithDetails, type Pet, type PetSize, type ShopCustomer } from '../../../lib/types'
import { formatDate, formatTime } from '../../../lib/format'

interface Props {
  shopId: string
  initialCustomerId?: string
  initialPetId?: string
  startNew?: boolean
}

type PetDetailTab = 'history' | 'services' | 'data'

export function PetsTab({ shopId, initialCustomerId, initialPetId, startNew=false }: Props) {
  const [pets, setPets] = useState<Pet[]>([])
  const [customers, setCustomers] = useState<ShopCustomer[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search,setSearch] = useState('')
  const [selected, setSelected] = useState<Pet | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(startNew)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)

  const [name, setName] = useState('')
  const [customerId, setCustomerId] = useState(initialCustomerId||'')
  const [newCustomerName, setNewCustomerName] = useState('')
  const [newCustomerPhone, setNewCustomerPhone] = useState('')
  const [size, setSize] = useState<PetSize>('medio')
  const [breed, setBreed] = useState('')
  const [species, setSpecies] = useState('cao')
  const [sex, setSex] = useState<'macho' | 'femea' | ''>('')
  const [notes, setNotes] = useState('')
  const [behavior, setBehavior] = useState('')
  const [allergies, setAllergies] = useState('')
  const [preferences, setPreferences] = useState('')
  const [weightKg, setWeightKg] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [specialNeeds, setSpecialNeeds] = useState('')
  const [recommendedFrequencyDays, setRecommendedFrequencyDays] = useState('')
  const [history, setHistory] = useState<BookingWithDetails[]>([])
  const [detailTab, setDetailTab] = useState<PetDetailTab>('history')

  const load = useCallback(async () => {
    const [{ data: p, error: petError }, { data: c, error: customerError }] = await Promise.all([
      supabase
        .from('pets')
        .select('*, shop_customers(*)')
        .eq('shop_id', shopId)
        .match(initialCustomerId ? {customer_id:initialCustomerId} : {})
        .order('name'),
      supabase.from('shop_customers').select('*').eq('shop_id', shopId).order('name'),
    ])
    setLoadError(petError || customerError ? 'Não foi possível carregar pets e responsáveis.' : '')
    setPets((p as Pet[]) || [])
    if(initialPetId)setSelected(((p as Pet[])||[]).find(pet=>pet.id===initialPetId)||null)
    setCustomers((c as ShopCustomer[]) || [])
    setLoading(false)
  }, [shopId,initialCustomerId,initialPetId])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!selected) {
      setHistory([])
      return
    }
    supabase
      .from('bookings')
      .select(`
        *,
        barbers(name),
        booking_services(service_id, services(name, price, duration_minutes))
      `)
      .eq('pet_id', selected.id)
      .order('date', { ascending: false })
      .order('time', { ascending: false })
      .limit(20)
      .then(({ data }) => setHistory((data as BookingWithDetails[]) || []))
  }, [selected])

  const resetForm = () => {
    setName('')
    setCustomerId('')
    setNewCustomerName('')
    setNewCustomerPhone('')
    setSize('medio')
    setBreed('')
    setSpecies('cao')
    setSex('')
    setNotes('')
    setBehavior('')
    setAllergies('')
    setPreferences('')
    setWeightKg('')
    setBirthDate('')
    setSpecialNeeds('')
    setRecommendedFrequencyDays('')
    setShowForm(false)
  }

  const savePet = async () => {
    if (!name.trim()) return
    let custId = customerId
    if (!custId) {
      const phone = newCustomerPhone.replace(/\D/g, '')
      if (!newCustomerName.trim() || phone.length < 10) {
        setToast('Informe o responsável (nome e WhatsApp) ou escolha um existente.')
        return
      }
      const { data: existing } = await supabase
        .from('shop_customers')
        .select('id')
        .eq('shop_id', shopId)
        .eq('phone', phone)
        .maybeSingle()
      if (existing) {
        custId = existing.id
      } else {
        const { data: created, error } = await supabase
          .from('shop_customers')
          .insert({
            shop_id: shopId,
            name: newCustomerName.trim(),
            phone,
          })
          .select('id')
          .single()
        if (error || !created) {
          setToast(error?.message || 'Erro ao criar cliente.')
          return
        }
        custId = created.id
      }
    }

    const { error } = await supabase.from('pets').insert({
      shop_id: shopId,
      customer_id: custId,
      name: name.trim(),
      size,
      breed: breed.trim() || null,
      species: species.trim() || 'cao',
      sex: sex || null,
      notes: notes.trim() || null,
      behavior: behavior.trim() || null,
      allergies: allergies.trim() || null,
      preferences: preferences.trim() || null,
      weight_kg: weightKg ? Number(weightKg) : null,
      birth_date: birthDate || null,
      special_needs: specialNeeds.trim() || null,
      recommended_frequency_days: recommendedFrequencyDays
        ? Number(recommendedFrequencyDays)
        : null,
    })
    if (error) {
      setToast(error.message)
      return
    }
    setToast('Pet cadastrado.')
    resetForm()
    load()
  }

  const uploadPhoto = async (pet: Pet, files: File[]) => {
    const file = files[0]
    if (!file) return
    setUploading(true)
    try {
      const url = await uploadShopMedia(shopId, file, 'gallery', setProgress)
      if (pet.photo_url) await deleteShopMedia(pet.photo_url)
      await supabase.from('pets').update({ photo_url: url }).eq('id', pet.id)
      setToast('Foto atualizada.')
      load()
      if (selected?.id === pet.id) setSelected({ ...pet, photo_url: url })
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Erro no upload')
    }
    setUploading(false)
  }

  const removePet = async (pet: Pet) => {
    if (!confirm(`Remover ${pet.name}?`)) return
    if (pet.photo_url) await deleteShopMedia(pet.photo_url)
    await supabase.from('pets').delete().eq('id', pet.id)
    if (selected?.id === pet.id) setSelected(null)
    load()
  }

  const updatePetSex = async (pet: Pet, value: '' | 'macho' | 'femea') => {
    const { error } = await supabase
      .from('pets')
      .update({ sex: value || null })
      .eq('id', pet.id)
      .eq('shop_id', shopId)

    if (error) {
      setToast(error.message)
      return
    }

    const updated = { ...pet, sex: value || null }
    setSelected(updated)
    setPets((current) => current.map((item) => (item.id === pet.id ? updated : item)))
    setToast('Sexo do pet atualizado.')
  }

  const updateReturnPlan = async (pet: Pet, rawValue: string) => {
    const value = rawValue.trim() ? Number(rawValue) : null
    if (value !== null && (!Number.isInteger(value) || value < 1 || value > 730)) {
      setToast('A frequência deve ser um número de dias entre 1 e 730.')
      return
    }
    const nextVisit =
      value && pet.last_visit
        ? (() => {
            const date = new Date(`${pet.last_visit}T12:00:00`)
            date.setDate(date.getDate() + value)
            return date.toISOString().slice(0, 10)
          })()
        : null
    const { error } = await supabase
      .from('pets')
      .update({ recommended_frequency_days: value, next_recommended_visit: nextVisit })
      .eq('id', pet.id)
      .eq('shop_id', shopId)
    if (error) {
      setToast(error.message)
      return
    }
    const updated = {
      ...pet,
      recommended_frequency_days: value,
      next_recommended_visit: nextVisit,
    }
    setSelected(updated)
    setToast('Plano de retorno atualizado.')
    load()
  }

  if (loading) return <LoadingBlock label="Carregando pets..." />

  const filteredPets = pets.filter(p=>`${p.name} ${p.breed||''} ${p.shop_customers?.name||''}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()))

  return (
    <div className="of-workspace">
      <Toast message={toast} onClose={() => setToast(null)} />
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-white">Pets</h2>
          <p className="text-sm text-charcoal-muted mt-1">Pets e histórico de cuidados.</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="rounded-lg bg-brass px-4 py-2 text-sm font-semibold text-charcoal"
        >
          + Novo pet
        </button>
      </div>

      <label className="mb-4 block text-sm text-charcoal-muted">Buscar pet<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Pet, raça ou tutor" className="mt-2 w-full rounded-lg border border-charcoal-light bg-charcoal p-3"/></label>
      {loadError && <div className="mb-4 flex flex-wrap items-center gap-3"><InlineError message={loadError} /><button type="button" onClick={()=>void load()} className="rounded-lg border border-charcoal-light px-3 text-sm text-white">Tentar novamente</button></div>}
      {showForm && (
        <div className="mb-8 of-work-panel space-y-3">
          <h3 className="font-medium text-white">Cadastrar pet</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel>Nome do pet</FieldLabel>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Thor"
                className="w-full rounded-lg border border-charcoal-light bg-charcoal px-4 py-2 text-white placeholder:text-charcoal-muted/60 focus:border-brass focus:outline-none"
              />
            </div>
            <div>
              <FieldLabel>Porte</FieldLabel>
              <select
                value={size}
                onChange={(e) => setSize(e.target.value as PetSize)}
                className="w-full rounded-lg border border-charcoal-light bg-charcoal px-4 py-2 text-white focus:border-brass focus:outline-none"
              >
                {PET_SIZES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel>Raça</FieldLabel>
              <input
                value={breed}
                onChange={(e) => setBreed(e.target.value)}
                placeholder="Ex: Golden Retriever"
                className="w-full rounded-lg border border-charcoal-light bg-charcoal px-4 py-2 text-white placeholder:text-charcoal-muted/60 focus:border-brass focus:outline-none"
              />
            </div>
            <div>
              <FieldLabel>Sexo</FieldLabel>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as '' | 'macho' | 'femea')}
                className="w-full rounded-lg border border-charcoal-light bg-charcoal px-4 py-2 text-white focus:border-brass focus:outline-none"
              >
                <option value="">—</option>
                <option value="macho">Macho</option>
                <option value="femea">Fêmea</option>
              </select>
            </div>
          </div>

          <div>
            <FieldLabel>Responsável existente</FieldLabel>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full rounded-lg border border-charcoal-light bg-charcoal px-4 py-2 text-white focus:border-brass focus:outline-none"
            >
              <option value="">Novo responsável…</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {customerLabel(c)} · {c.phone}
                </option>
              ))}
            </select>
          </div>
          {!customerId && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel>Nome do responsável</FieldLabel>
                <input
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  placeholder="Ex: Maria Silva"
                  className="w-full rounded-lg border border-charcoal-light bg-charcoal px-4 py-2 text-white placeholder:text-charcoal-muted/60 focus:border-brass focus:outline-none"
                />
              </div>
              <div>
                <FieldLabel>WhatsApp</FieldLabel>
                <input
                  value={newCustomerPhone}
                  onChange={(e) => setNewCustomerPhone(formatPhone(e.target.value))}
                  placeholder="Ex: (11) 99999-9999"
                  className="w-full rounded-lg border border-charcoal-light bg-charcoal px-4 py-2 text-white placeholder:text-charcoal-muted/60 focus:border-brass focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <FieldLabel>Comportamento / observações</FieldLabel>
            <textarea
              value={behavior || notes}
              onChange={(e) => {
                setBehavior(e.target.value)
                setNotes(e.target.value)
              }}
              rows={2}
              placeholder='Ex: "Fica agitado com secador."'
              className="w-full rounded-lg border border-charcoal-light bg-charcoal px-4 py-2 text-white placeholder:text-charcoal-muted/60 focus:border-brass focus:outline-none"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel>Alergias</FieldLabel>
              <input
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                className="w-full rounded-lg border border-charcoal-light bg-charcoal px-4 py-2 text-white focus:border-brass focus:outline-none"
              />
            </div>
            <div>
              <FieldLabel>Preferências de banho/tosa</FieldLabel>
              <input
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                className="w-full rounded-lg border border-charcoal-light bg-charcoal px-4 py-2 text-white focus:border-brass focus:outline-none"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <FieldLabel>Peso (kg)</FieldLabel>
              <input
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                type="number"
                className="w-full rounded-lg border border-charcoal-light bg-charcoal px-4 py-2 text-white focus:border-brass focus:outline-none"
              />
            </div>
            <div>
              <FieldLabel>Nascimento</FieldLabel>
              <input
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                type="date"
                className="w-full rounded-lg border border-charcoal-light bg-charcoal px-4 py-2 text-white focus:border-brass focus:outline-none"
              />
            </div>
            <div>
              <FieldLabel>Necessidades especiais</FieldLabel>
              <input
                value={specialNeeds}
                onChange={(e) => setSpecialNeeds(e.target.value)}
                className="w-full rounded-lg border border-charcoal-light bg-charcoal px-4 py-2 text-white focus:border-brass focus:outline-none"
              />
            </div>
            <div>
              <FieldLabel>Retorno recomendado (dias)</FieldLabel>
              <input
                value={recommendedFrequencyDays}
                onChange={(e) => setRecommendedFrequencyDays(e.target.value)}
                type="number"
                min="1"
                max="730"
                placeholder="Ex: 30"
                className="w-full rounded-lg border border-charcoal-light bg-charcoal px-4 py-2 text-white focus:border-brass focus:outline-none"
              />
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              onClick={savePet}
              className="rounded-lg bg-brass px-4 py-2 font-semibold text-charcoal"
            >
              Salvar pet
            </button>
            <button
              onClick={resetForm}
              className="rounded-lg border border-charcoal-light px-4 py-2 text-charcoal-muted"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          {!loadError && pets.length === 0 ? (
            <EmptyState title="Os pets aparecem aqui" description="Cadastre o primeiro pet para consultar cuidados e atendimentos em seu perfil." actionLabel="Cadastrar pet" onAction={()=>setShowForm(true)} />
          ) : !loadError && filteredPets.length === 0 ? (
            <EmptyState title="Nenhum pet encontrado" description="Confira o nome, a raça ou o tutor e tente outra busca." actionLabel="Limpar busca" onAction={()=>setSearch('')} />
          ) : (
            filteredPets.map((pet) => (
              <button
                key={pet.id}
                type="button"
                onClick={() => {
                  setSelected(pet)
                  setDetailTab('history')
                }}
                className={`flex w-full items-center gap-4 rounded-2xl border bg-charcoal-dark/30 p-4 text-left transition-colors ${
                  selected?.id === pet.id
                    ? 'border-brass bg-brass/10'
                    : 'border-charcoal-light hover:border-brass/50'
                }`}
              >
                {pet.photo_url ? (
                  <img
                    src={pet.photo_url}
                    alt=""
                    className="h-14 w-14 rounded-xl object-cover"
                  />
                ) : (
                  <DefaultAvatar name={pet.name} className="h-14 w-14 text-xl rounded-xl" />
                )}
                <div className="min-w-0 break-words">
                  <p className="text-lg font-semibold text-white">{pet.name}</p>
                  <p className="text-xs text-charcoal-muted">
                    {pet.breed || 'Sem raça'} · {petSizeLabel(pet.size)}
                  </p>
                  <p className="text-xs text-charcoal-muted">
                    {customerLabel(pet.shop_customers)}
                    {pet.shop_customers?.name?.trim() && pet.shop_customers?.phone ? ` · ${formatPhone(pet.shop_customers.phone)}` : ''}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>

        {selected && (
          <div className="of-work-panel">
            <div className="flex flex-col items-center text-center mb-4">
              {selected.photo_url ? (
                <img
                  src={selected.photo_url}
                  alt={selected.name}
                  className="h-32 w-32 rounded-2xl object-cover border border-charcoal-light"
                />
              ) : (
                <DefaultAvatar name={selected.name} className="h-32 w-32 text-4xl rounded-2xl" />
              )}
              <h3 className="font-display text-2xl text-brass mt-3">{selected.name}</h3>
              <p className="text-sm text-charcoal-muted">
                {selected.breed || selected.species} · Porte {petSizeLabel(selected.size)}
              </p>
              <ImageDropzone
                onFiles={(f) => uploadPhoto(selected, f)}
                disabled={uploading}
                className="mt-3 rounded border border-dashed border-charcoal-light px-3 py-1 text-xs text-brass"
              >
                {selected.photo_url ? 'Trocar foto' : 'Adicionar foto'}
              </ImageDropzone>
              {uploading && (
                <div className="mt-2 w-40">
                  <ProgressBar value={progress} />
                </div>
              )}
            </div>
            <div className="mb-4 grid grid-cols-3 rounded-xl border border-charcoal-light bg-charcoal-light/20 p-1">
              {([
                ['history', 'Histórico'],
                ['services', 'Serviços'],
                ['data', 'Dados'],
              ] as const).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setDetailTab(tab)}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    detailTab === tab
                      ? 'bg-brass text-charcoal'
                      : 'text-charcoal-muted hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {detailTab === 'history' && (
              <div className="space-y-3 text-left">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.16em] text-charcoal-muted">
                    Histórico do pet
                  </p>
                  <p className="mt-1 text-sm text-charcoal-muted">
                    Atendimentos registrados para {selected.name}.
                  </p>
                </div>
                {history.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-charcoal-light p-4">
                    <p className="text-sm text-charcoal-muted">Sem atendimentos registrados.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {history.map((b) => {
                      const services = (b.booking_services || []).map((bs) => bs.services.name)
                      const isNext =
                        (b.status === 'scheduled' || b.status === 'confirmed') &&
                        b.date >= new Date().toISOString().slice(0, 10)
                      return (
                        <div
                          key={b.id}
                          className="rounded-xl border border-charcoal-light bg-charcoal-light/20 p-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-medium text-white">
                                {formatDate(b.date)} · {formatTime(b.time)}
                              </p>
                              <p className="mt-1 text-sm text-charcoal-muted">
                                {services.join(' · ') || 'Serviço não informado'}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full border border-charcoal-light px-2 py-1 text-[11px] text-charcoal-muted">
                              {isNext ? 'Próximo' : bookingStatusLabel(b.status || 'scheduled')}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {detailTab === 'services' && (
              <div className="space-y-3 text-left">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.16em] text-charcoal-muted">
                    Serviços do pet
                  </p>

                </div>
                {(() => {
                  const serviceStats = new Map<string, { count: number; lastDate: string }>()
                  history.forEach((booking) => {
                    ;(booking.booking_services || []).forEach((item) => {
                      const serviceName = item.services.name
                      const current = serviceStats.get(serviceName)
                      serviceStats.set(serviceName, {
                        count: (current?.count || 0) + 1,
                        lastDate:
                          !current || booking.date > current.lastDate
                            ? booking.date
                            : current.lastDate,
                      })
                    })
                  })
                  const services = Array.from(serviceStats.entries()).sort(
                    (a, b) => b[1].count - a[1].count,
                  )

                  if (services.length === 0) {
                    return (
                      <div className="rounded-xl border border-dashed border-charcoal-light p-4">
                        <p className="text-sm text-charcoal-muted">
                          Nenhum serviço registrado para este pet ainda.
                        </p>
                      </div>
                    )
                  }

                  return (
                    <div className="space-y-2">
                      {services.map(([serviceName, stat]) => (
                        <div
                          key={serviceName}
                          className="flex items-center justify-between gap-3 rounded-xl border border-charcoal-light bg-charcoal-light/20 p-3"
                        >
                          <div>
                            <p className="font-medium text-white">{serviceName}</p>
                            <p className="mt-1 text-xs text-charcoal-muted">
                              Último registro: {formatDate(stat.lastDate)}
                            </p>
                          </div>
                          <span className="rounded-full bg-brass/10 px-2.5 py-1 text-xs font-medium text-brass">
                            {stat.count}x
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                })()}
              </div>
            )}

            {detailTab === 'data' && (
              <div className="space-y-4 text-sm text-left">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-charcoal-light bg-charcoal-light/20 p-3">
                    <p className="text-xs text-charcoal-muted">Responsável</p>
                    <p className="mt-1 font-medium text-white">
                      {customerLabel(selected.shop_customers)}
                    </p>
                    {selected.shop_customers?.phone && (
                      <p className="mt-0.5 text-xs text-charcoal-muted">
                        {formatPhone(selected.shop_customers.phone)}
                      </p>
                    )}
                  </div>
                  {whatsappUrl(selected.shop_customers?.phone) && (
                    <a
                      href={whatsappUrl(selected.shop_customers?.phone) || '#'}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm font-semibold text-emerald-300"
                    >
                      WhatsApp do responsável
                    </a>
                  )}
                  <div className="rounded-xl border border-charcoal-light bg-charcoal-light/20 p-3">
                    <p className="text-xs text-charcoal-muted">Perfil</p>
                    <p className="mt-1 font-medium text-white">
                      {selected.breed || selected.species} · {petSizeLabel(selected.size)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <select
                        value={selected.sex || ''}
                        onChange={(event) =>
                          updatePetSex(
                            selected,
                            event.target.value as '' | 'macho' | 'femea',
                          )
                        }
                        aria-label="Sexo do pet"
                        className="rounded-lg border border-charcoal-light bg-charcoal px-2.5 py-1.5 text-xs text-white focus:border-brass focus:outline-none"
                      >
                        <option value="">Sexo</option>
                        <option value="macho">Macho</option>
                        <option value="femea">Fêmea</option>
                      </select>
                      {selected.weight_kg && (
                        <span className="text-xs text-charcoal-muted">
                          {selected.weight_kg} kg
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {(selected.behavior || selected.notes || selected.allergies || selected.preferences || selected.special_needs) && (
                  <div className="space-y-3 rounded-xl border border-charcoal-light p-4">
                    {(selected.behavior || selected.notes) && (
                      <div>
                        <p className="text-xs text-charcoal-muted">Comportamento / observações</p>
                        <p className="mt-1 text-white">{selected.behavior || selected.notes}</p>
                      </div>
                    )}
                    {selected.allergies && (
                      <div>
                        <p className="text-xs text-charcoal-muted">Alergias</p>
                        <p className="mt-1 text-white">{selected.allergies}</p>
                      </div>
                    )}
                    {selected.preferences && (
                      <div>
                        <p className="text-xs text-charcoal-muted">Preferências de banho/tosa</p>
                        <p className="mt-1 text-white">{selected.preferences}</p>
                      </div>
                    )}
                    {selected.special_needs && (
                      <div>
                        <p className="text-xs text-charcoal-muted">Necessidades especiais</p>
                        <p className="mt-1 text-white">{selected.special_needs}</p>
                      </div>
                    )}
                  </div>
                )}

                {selected.birth_date && (
                  <div className="rounded-xl border border-charcoal-light bg-charcoal-light/20 p-3">
                    <p className="text-xs text-charcoal-muted">Nascimento</p>
                    <p className="mt-1 text-white">{formatDate(selected.birth_date)}</p>
                  </div>
                )}

                <div className="rounded-xl border border-charcoal-light p-4">
                  <FieldLabel>Plano de retorno</FieldLabel>
                  <input
                    key={`${selected.id}-${selected.recommended_frequency_days || ''}`}
                    type="number"
                    min="1"
                    max="730"
                    defaultValue={selected.recommended_frequency_days || ''}
                    onBlur={(event) => updateReturnPlan(selected, event.target.value)}
                    placeholder="Frequência em dias"
                    className="w-full rounded-lg border border-charcoal-light bg-charcoal px-3 py-2 text-white focus:border-brass focus:outline-none"
                  />
                  <p className="mt-2 text-xs text-charcoal-muted">
                    {selected.last_visit
                      ? `Última visita: ${formatDate(selected.last_visit)}`
                      : 'A última visita será registrada ao concluir um atendimento.'}
                    {selected.next_recommended_visit
                      ? ` · Próximo retorno: ${formatDate(selected.next_recommended_visit)}`
                      : ''}
                  </p>
                </div>
              </div>
            )}
            <button
              onClick={() => removePet(selected)}
              className="mt-6 text-sm text-red-400 hover:text-red-300"
            >
              Remover pet
            </button>
            <p className="mt-4 text-xs text-charcoal-muted">
              <Link to="?aba=customers" className="text-brass hover:underline">
                Ver clientes
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
