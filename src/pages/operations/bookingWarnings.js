import { addDays } from '../../utils/date'

export async function loadRoomBookingWarnings(api, roomId, startDate, endDate) {
  const warnings = new Map()
  let cursor = startDate
  while (cursor < endDate) {
    const remainingDays = Math.ceil((Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${cursor}T00:00:00Z`)) / 86400000)
    const chunkEnd = addDays(cursor, Math.min(31, remainingDays))
    const calendar = await api.operations.getOperationsCalendar({ startDate: cursor, endDate: chunkEnd })
    const room = calendar.rooms?.find((item) => item.id === roomId)
    for (const booking of room?.bookings ?? []) {
      const warning = { ...booking, warningType: booking.checkInDate >= startDate && booking.checkInDate < endDate && booking.stayStatus !== 'CHECKED_IN' ? 'ARRIVING' : 'OCCUPIED' }
      const existing = warnings.get(booking.bookingId)
      if (!existing || warning.warningType === 'ARRIVING') warnings.set(booking.bookingId, warning)
    }
    cursor = chunkEnd
  }
  return [...warnings.values()]
}
