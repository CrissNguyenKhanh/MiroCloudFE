import { apiConfig, assertRealApiConfig } from './config'
import { httpApi } from './http'
import { mockApi, resetMockApi } from './mock/mockAdapter'
import { getApiSession } from './session'
import { addDays, todayISO } from '../utils/date'

export const isMockMode = apiConfig.useMock

if (!isMockMode) assertRealApiConfig()

export const api = isMockMode ? mockApi : httpApi

const mockOperationsTasks = [{ id: 'mock-task-101', roomId: 'mock-room-101', roomNumber: '101', roomName: 'Deluxe Garden',
  taskType: 'CHECKOUT_CLEAN', priority: 'NORMAL', status: 'PENDING', notes: 'Kiểm tra khăn và đồ dùng.', assignedTo: null,
  dueAt: null, startedAt: null, completedAt: null }]
const mockOperationRooms = [
  { id: 'mock-room-101', roomNumber: '101', name: 'Deluxe Garden', roomType: 'deluxe', floor: 1, capacity: 2, status: 'ACTIVE', housekeepingStatus: 'CLEAN', maintenanceStatus: 'NONE', occupancyStatus: 'VACANT' },
  { id: 'mock-room-102', roomNumber: '102', name: 'Cloud Suite', roomType: 'suite', floor: 1, capacity: 3, status: 'ACTIVE', housekeepingStatus: 'DIRTY', maintenanceStatus: 'NEEDED', occupancyStatus: 'ARRIVING_TODAY', bookingCode: 'BK-DEMO-102' },
  { id: 'mock-room-201', roomNumber: '201', name: 'River View', roomType: 'deluxe', floor: 2, capacity: 2, status: 'ACTIVE', housekeepingStatus: 'CLEANING', maintenanceStatus: 'NONE', occupancyStatus: 'OCCUPIED' },
  { id: 'mock-room-301', roomNumber: '301', name: 'Family Haven', roomType: 'family', floor: 3, capacity: 4, status: 'INACTIVE', housekeepingStatus: 'INSPECTED', maintenanceStatus: 'IN_PROGRESS', occupancyStatus: 'VACANT' },
]
if (isMockMode) api.operations = {
  async getReceptionOverview(params = {}) {
    const date = params.date ?? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
    return { date, arrivalsToday: [], departuresToday: [], pendingBookings: [], inHouseCount: 0,
      arrivalCount: 0, departureCount: 0, pendingBookingCount: 0 }
  },
  async getHousekeepingTasks({ mine = false } = {}) {
    const userId = getApiSession().user?.id
    return structuredClone(mockOperationsTasks.filter((task) => !mine || task.assignedTo === userId))
  },
  async updateHousekeepingTaskStatus(taskId, { status } = {}) {
    const task = mockOperationsTasks.find((item) => item.id === taskId)
    if (!task) throw new Error('Không tìm thấy nhiệm vụ buồng phòng.')
    const transitions = { PENDING: 'IN_PROGRESS', IN_PROGRESS: 'COMPLETED' }
    if (transitions[task.status] !== status) throw new Error('Trạng thái nhiệm vụ không hợp lệ.')
    task.status = status
    if (status === 'IN_PROGRESS') { task.assignedTo ??= getApiSession().user?.id; task.startedAt = new Date().toISOString() }
    if (status === 'COMPLETED') task.completedAt = new Date().toISOString()
    return structuredClone(task)
  },
  async getOperationRooms(params = {}) {
    const userRole = String(getApiSession().user?.role ?? '').toUpperCase()
    const rooms = mockOperationRooms.filter((room) =>
      (params.floor === undefined || room.floor === Number(params.floor)) &&
      (!params.housekeepingStatus || room.housekeepingStatus === params.housekeepingStatus) &&
      (!params.maintenanceStatus || room.maintenanceStatus === params.maintenanceStatus) &&
      (!params.occupancyStatus || room.occupancyStatus === params.occupancyStatus))
    const summary = { totalRooms: rooms.length, byOccupancy: {}, byHousekeepingStatus: {}, byMaintenanceStatus: {} }
    rooms.forEach((room) => {
      summary.byOccupancy[room.occupancyStatus] = (summary.byOccupancy[room.occupancyStatus] ?? 0) + 1
      summary.byHousekeepingStatus[room.housekeepingStatus] = (summary.byHousekeepingStatus[room.housekeepingStatus] ?? 0) + 1
      summary.byMaintenanceStatus[room.maintenanceStatus] = (summary.byMaintenanceStatus[room.maintenanceStatus] ?? 0) + 1
    })
    return { rooms: structuredClone(rooms.map((room) => userRole === 'HOUSEKEEPING' ? (({ bookingCode: _code, ...safe }) => safe)(room) : room)),
      floors: [1, 2, 3], summary }
  },
  async updateRoomOperationStatus(roomId, payload = {}) {
    const room = mockOperationRooms.find((item) => item.id === roomId)
    if (!room) throw new Error('Không tìm thấy phòng.')
    Object.assign(room, payload, { updatedAt: new Date().toISOString() })
    return structuredClone({ roomId: room.id, housekeepingStatus: room.housekeepingStatus,
      maintenanceStatus: room.maintenanceStatus, updatedAt: room.updatedAt })
  },
  async getOperationsCalendar(params = {}) {
    const startDate = params.startDate ?? todayISO()
    const endDate = params.endDate ?? addDays(startDate, 7)
    const bookings = [
      { bookingId: 'mock-booking-101', bookingCode: 'BK-DEMO-101', roomId: 'mock-room-101', checkInDate: addDays(startDate, 1), checkOutDate: addDays(startDate, 4), guests: 2, stayStatus: 'NOT_CHECKED_IN' },
      { bookingId: 'mock-booking-102', bookingCode: 'BK-DEMO-102', roomId: 'mock-room-102', checkInDate: addDays(startDate, -1), checkOutDate: addDays(startDate, 2), guests: 1, stayStatus: 'CHECKED_IN' },
      { bookingId: 'mock-booking-201', bookingCode: 'BK-DEMO-201', roomId: 'mock-room-201', checkInDate: addDays(startDate, 4), checkOutDate: addDays(startDate, 8), guests: 3, stayStatus: 'CHECKED_OUT' },
    ]
    const rooms = mockOperationRooms.filter((room) =>
      (params.floor === undefined || room.floor === Number(params.floor)) &&
      (!params.roomType || room.roomType === params.roomType))
      .map((room) => ({ id: room.id, roomNumber: room.roomNumber, name: room.name, roomType: room.roomType, floor: room.floor, capacity: room.capacity,
        bookings: bookings.filter((booking) => booking.roomId === room.id && booking.checkInDate < endDate && booking.checkOutDate > startDate) }))
    return { startDate, endDate, floors: [1, 2, 3], roomTypes: ['deluxe', 'suite', 'family'], rooms: structuredClone(rooms) }
  },
  async getOperationsArrivals(params = {}) {
    const date = params.date ?? todayISO()
    const search = String(params.search ?? '').toLowerCase()
    const rows = [
      { bookingId: 'mock-booking-101', bookingCode: 'BK-DEMO-101', roomId: 'mock-room-101', roomNumber: '101', roomName: 'Deluxe Garden', floor: 1, checkInDate: date, checkOutDate: addDays(date, 2), guests: 2, stayId: null, stayStatus: null, housekeepingStatus: 'CLEAN', maintenanceStatus: 'NONE' },
      { bookingId: 'mock-booking-102', bookingCode: 'BK-DEMO-102', roomId: 'mock-room-102', roomNumber: '102', roomName: 'Cloud Suite', floor: 1, checkInDate: date, checkOutDate: addDays(date, 3), guests: 1, stayId: 'mock-stay-102', stayStatus: 'CHECKED_IN', housekeepingStatus: 'DIRTY', maintenanceStatus: 'NEEDED' },
    ].filter((row) => (!search || row.bookingCode.toLowerCase().includes(search) || row.roomNumber.toLowerCase().includes(search)) &&
      (params.status === undefined || params.status === 'ALL' || (params.status === 'CHECKED_IN' ? row.stayStatus === 'CHECKED_IN' : row.stayStatus !== 'CHECKED_IN')))
    return structuredClone(rows)
  },
  async getOperationsDepartures(params = {}) {
    const date = params.date ?? todayISO()
    const search = String(params.search ?? '').toLowerCase()
    const rows = [
      { stayId: 'mock-stay-201', bookingId: 'mock-booking-201', bookingCode: 'BK-DEMO-201', roomId: 'mock-room-201', roomNumber: '201', roomName: 'River View', floor: 2, checkInDate: addDays(date, -2), checkOutDate: date, checkedInAt: `${addDays(date, -2)}T14:00:00+07:00`, guests: 2, isOverdue: false },
      { stayId: 'mock-stay-301', bookingId: 'mock-booking-301', bookingCode: 'BK-DEMO-301', roomId: 'mock-room-301', roomNumber: '301', roomName: 'Family Haven', floor: 3, checkInDate: addDays(date, -4), checkOutDate: addDays(date, -1), checkedInAt: `${addDays(date, -4)}T14:00:00+07:00`, guests: 4, isOverdue: true },
    ].filter((row) => (!search || row.bookingCode.toLowerCase().includes(search) || row.roomNumber.toLowerCase().includes(search)) &&
      (params.overdueOnly !== true || row.isOverdue))
    return structuredClone(rows)
  },
}

export function resetMockDemo() {
  return resetMockApi()
}

export { ApiError, getErrorMessage } from './errors'
