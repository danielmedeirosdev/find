import { describe, expect, it } from 'vitest'
import { buildReschedulePayload, canReschedule, isSameSlot, slotLabel } from '../reschedule'
import { availableBookingTimes, upcomingAvailableDates, addDaysToIso, type BookingAvailability } from '../booking'
import type { BarberSchedule, ShopClosure, ShopExtraOpening } from '../types'

const booking = {
  id: 'booking-1',
  status: 'confirmed',
  barber_id: 'pro-1',
  date: '2026-12-09',
  time: '15:00:00',
  notes: 'Alergia a perfume',
  duration_minutes: 90,
  booking_services: [{ service_id: 'bath' }, { service_id: 'hydration' }],
} as Parameters<typeof buildReschedulePayload>[0]

describe('reschedule payload', () => {
  it('keeps the same booking, services, notes and reserved time', () => {
    expect(buildReschedulePayload(booking, { professionalId: 'pro-1', date: '2026-12-10', time: '09:00' })).toEqual({
      p_booking_id: 'booking-1',
      p_service_ids: ['bath', 'hydration'],
      p_date: '2026-12-10',
      p_time: '09:00',
      p_notes: 'Alergia a perfume',
      p_barber_id: 'pro-1',
      p_reserved_minutes: 90,
    })
  })

  it('only reschedules appointments that have not started', () => {
    expect(canReschedule('scheduled')).toBe(true)
    expect(canReschedule('confirmed')).toBe(true)
    for (const status of ['in_progress', 'awaiting_payment', 'completed', 'cancelled', 'no_show'] as const) {
      expect(canReschedule(status)).toBe(false)
      expect(() => buildReschedulePayload({ ...booking, status }, { professionalId: 'pro-1', date: '2026-12-10', time: '09:00' })).toThrow(/ainda não começaram/)
    }
  })

  it('refuses the current slot and incomplete choices', () => {
    expect(isSameSlot(booking, { professionalId: 'pro-1', date: '2026-12-09', time: '15:00' })).toBe(true)
    expect(() => buildReschedulePayload(booking, { professionalId: 'pro-1', date: '2026-12-09', time: '15:00' })).toThrow(/diferente/)
    expect(() => buildReschedulePayload(booking, { professionalId: 'pro-1', date: '2026-12-10', time: '' })).toThrow(/nova data/)
    expect(() => buildReschedulePayload({ ...booking, booking_services: [] }, { professionalId: 'pro-1', date: '2026-12-10', time: '09:00' })).toThrow(/serviços/)
  })

  it('accepts moving to another professional at the same time', () => {
    expect(buildReschedulePayload(booking, { professionalId: 'pro-2', date: '2026-12-09', time: '15:00' }).p_barber_id).toBe('pro-2')
  })

  it('describes the slot in plain Portuguese', () => {
    expect(slotLabel('2026-12-10', '09:00:00')).toMatch(/10\/12 às 09:00$/)
  })
})

describe('date-first availability for rescheduling', () => {
  // Wednesday to Saturday, 09:00-18:00. Tuesdays closed except an extra day.
  const schedules: BarberSchedule[] = [3, 4, 5, 6].map((day) => ({ id: `s${day}`, barber_id: 'pro-1', day_of_week: day, is_active: true, start_time: '09:00', end_time: '18:00' }))
  const extraTuesday: ShopExtraOpening = { id: 'x', shop_id: 'shop', opens_on: '2026-12-22', start_time: '09:00', end_time: '18:00', label: 'Dia extra' }
  const christmas: ShopClosure = { id: 'c', shop_id: 'shop', starts_on: '2026-12-25', ends_on: '2026-12-25', label: 'Natal' }
  const availability: BookingAvailability = {
    schedules,
    occupiedSlots: [
      // The booking being moved (excluded by the picker) and another client tomorrow at 09:00.
      { shop_id: 'shop', barber_id: 'pro-1', date: '2026-12-10', time: '09:00', duration_minutes: 60 },
    ],
    timeOff: [],
    closures: [christmas],
    extraOpenings: [extraTuesday],
    mappings: [],
  }
  const now = new Date('2026-12-09T13:00:00Z') // 10:00 in São Paulo, Wednesday

  it('blocks a slot already taken by another booking of the same professional', () => {
    const tomorrow = availableBookingTimes(availability, 'pro-1', '2026-12-10', 60, now)
    expect(tomorrow).not.toContain('09:00')
    expect(tomorrow).not.toContain('09:45')
    expect(tomorrow).toContain('10:00')
  })

  it('lists upcoming dates across weekdays, skipping closed days and including extra days', () => {
    const dates = upcomingAvailableDates(availability, 'pro-1', 60, now, 21, 20)
    expect(dates[0]).toBe('2026-12-09')
    expect(dates).toContain('2026-12-10')
    expect(dates).toContain('2026-12-22')
    expect(dates).not.toContain('2026-12-15')
    expect(dates).not.toContain('2026-12-25')
    expect(dates).not.toContain('2026-12-13')
  })

  it('respects the service duration at the end of the day', () => {
    expect(availableBookingTimes(availability, 'pro-1', '2026-12-11', 120, now).slice(-1)[0]).toBe('16:00')
  })

  it('adds days by calendar date', () => {
    expect(addDaysToIso('2026-12-31', 1)).toBe('2027-01-01')
  })
})
