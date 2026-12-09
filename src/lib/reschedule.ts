import type { BookingWithDetails } from './types'

/** Só agendamentos que ainda não começaram podem mudar de dia ou horário. */
export const RESCHEDULABLE_STATUSES = ['scheduled', 'confirmed'] as const

export function canReschedule(status: string | null | undefined): boolean {
  return (RESCHEDULABLE_STATUSES as readonly string[]).includes(status || 'scheduled')
}

export interface RescheduleSelection {
  professionalId: string
  date: string
  time: string
}

/** Argumentos de edit_booking_reservation que mudam só data, horário e profissional. */
export interface ReschedulePayload {
  p_booking_id: string
  p_service_ids: string[]
  p_date: string
  p_time: string
  p_notes: string | null
  p_barber_id: string
  p_reserved_minutes: number | null
}

type ReschedulableBooking = Pick<BookingWithDetails, 'id' | 'status' | 'barber_id' | 'date' | 'time' | 'notes' | 'duration_minutes' | 'booking_services'>

export function isSameSlot(booking: Pick<BookingWithDetails, 'barber_id' | 'date' | 'time'>, selection: RescheduleSelection): boolean {
  return booking.barber_id === selection.professionalId && booking.date === selection.date && booking.time.slice(0, 5) === selection.time.slice(0, 5)
}

/**
 * Mantém tudo o que foi combinado (serviços, observações, tempo reservado,
 * valor, pacote e situação): o servidor atualiza o mesmo registro e só troca
 * a data, o horário e, se escolhido, o profissional.
 */
export function buildReschedulePayload(booking: ReschedulableBooking, selection: RescheduleSelection): ReschedulePayload {
  if (!canReschedule(booking.status)) throw new Error('Só é possível remarcar atendimentos que ainda não começaram.')
  const serviceIds = [...new Set((booking.booking_services || []).map((item) => item.service_id))]
  if (serviceIds.length === 0) throw new Error('Este atendimento não tem serviços registrados. Use "Editar" para conferir antes de remarcar.')
  if (!selection.professionalId || !selection.date || !selection.time) throw new Error('Escolha a nova data e o horário.')
  if (isSameSlot(booking, selection)) throw new Error('Escolha uma data ou horário diferente do atual.')
  return {
    p_booking_id: booking.id,
    p_service_ids: serviceIds,
    p_date: selection.date,
    p_time: selection.time.slice(0, 5),
    p_notes: booking.notes ?? null,
    p_barber_id: selection.professionalId,
    p_reserved_minutes: booking.duration_minutes ?? null,
  }
}

/** Ex.: "qui., 10/12 às 09:00". */
export function slotLabel(date: string, time: string): string {
  const day = new Date(`${date}T12:00:00`)
  const weekday = day.toLocaleDateString('pt-BR', { weekday: 'short' })
  const dayMonth = day.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  return `${weekday} ${dayMonth} às ${time.slice(0, 5)}`
}
