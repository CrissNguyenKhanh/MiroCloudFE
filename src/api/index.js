import { apiConfig, assertRealApiConfig } from './config'
import { httpApi } from './http'
import { mockApi, resetMockApi } from './mock/mockAdapter'
import { getApiSession } from './session'
import { readMockState, updateMockState } from './mock/store'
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
const mockStayFixtureDate = todayISO()
const mockStayBookings = [
  { bookingId: 'mock-booking-101', bookingCode: 'BK-DEMO-101', roomId: 'mock-room-101', roomNumber: '101', roomName: 'Deluxe Garden', floor: 1, checkInDate: addDays(mockStayFixtureDate, 0), checkOutDate: addDays(mockStayFixtureDate, 2), guests: 2, totalPrice: 2400000 },
  { bookingId: 'mock-booking-102', bookingCode: 'BK-DEMO-102', roomId: 'mock-room-102', roomNumber: '102', roomName: 'Cloud Suite', floor: 1, checkInDate: addDays(mockStayFixtureDate, 0), checkOutDate: addDays(mockStayFixtureDate, 3), guests: 1, totalPrice: 1800000 },
  { bookingId: 'mock-booking-201', bookingCode: 'BK-DEMO-201', roomId: 'mock-room-201', roomNumber: '201', roomName: 'River View', floor: 2, checkInDate: addDays(mockStayFixtureDate, -2), checkOutDate: addDays(mockStayFixtureDate, 0), guests: 2, totalPrice: 3200000 },
  { bookingId: 'mock-booking-301', bookingCode: 'BK-DEMO-301', roomId: 'mock-room-301', roomNumber: '301', roomName: 'Family Haven', floor: 3, checkInDate: addDays(mockStayFixtureDate, -4), checkOutDate: addDays(mockStayFixtureDate, -1), guests: 4, totalPrice: 5200000 },
]
const mockStayRecords = [
  { id: 'mock-stay-102', bookingId: 'mock-booking-102', roomId: 'mock-room-102', status: 'CHECKED_IN', checkedInAt: new Date().toISOString(), checkedOutAt: null, notes: '' },
  { id: 'mock-stay-201', bookingId: 'mock-booking-201', roomId: 'mock-room-201', status: 'CHECKED_IN', checkedInAt: new Date().toISOString(), checkedOutAt: null, notes: '' },
  { id: 'mock-stay-301', bookingId: 'mock-booking-301', roomId: 'mock-room-301', status: 'CHECKED_IN', checkedInAt: new Date().toISOString(), checkedOutAt: null, notes: '' },
]
const initialMockOperationsState = structuredClone({ tasks: mockOperationsTasks, rooms: mockOperationRooms, stays: mockStayRecords, bookings: mockStayBookings })
const initialMockMaintenance = [
  { id: 'mock-maintenance-102', roomId: 'mock-room-102', roomNumber: '102', roomName: 'Cloud Suite', floor: 1, title: 'Điều hòa phát tiếng ồn', description: 'Cần kiểm tra dàn lạnh.', priority: 'HIGH', status: 'OPEN', blockStartDate: null, blockEndDate: null, reportedBy: 'staff-housekeeping', createdAt: new Date().toISOString() },
  { id: 'mock-maintenance-301', roomId: 'mock-room-301', roomNumber: '301', roomName: 'Family Haven', floor: 3, title: 'Kiểm tra hệ thống điện', description: 'Đang xử lý theo lịch bảo trì.', priority: 'URGENT', status: 'IN_PROGRESS', blockStartDate: todayISO(), blockEndDate: addDays(todayISO(), 2), reportedBy: 'staff-manager', createdAt: new Date().toISOString() },
]
const initialMockStayRequests = [
  { id: 'mock-stay-request-201', stayId: 'mock-stay-201', bookingId: 'mock-booking-201', roomId: 'mock-room-201', category: 'AMENITIES', title: 'Xin thêm gối', notes: 'Hai gối bổ sung.', status: 'PENDING', handledBy: null, handledAt: null, createdAt: new Date().toISOString() },
]
const ensureMockOperationsState = (state) => {
  state.maintenanceRequests ??= structuredClone(initialMockMaintenance)
  state.stayRequests ??= structuredClone(initialMockStayRequests)
  state.operationLogs ??= [
    { id: 'mock-log-1', actorId: 'staff-manager', actorRole: 'MANAGER', action: 'MAINTENANCE_CREATED', entityType: 'MAINTENANCE_REQUEST', entityId: 'mock-maintenance-102', roomId: 'mock-room-102', summary: 'Maintenance request created', metadata: { priority: 'HIGH' }, createdAt: new Date().toISOString() },
    { id: 'mock-log-2', actorId: 'staff-housekeeping', actorRole: 'HOUSEKEEPING', action: 'STAY_REQUEST_STATUS_UPDATED', entityType: 'STAY_REQUEST', entityId: 'mock-stay-request-201', roomId: 'mock-room-201', summary: 'Stay request status updated', metadata: { status: 'IN_PROGRESS' }, createdAt: new Date().toISOString() },
  ]
  return state
}
const appendMockOperationLog = (state, { action, entityType, entityId, roomId, summary, metadata = {} }) => {
  const user = getApiSession().user ?? { id: 'demo-staff', role: 'MANAGER' }
  state.operationLogs.push({ id: `mock-log-${Date.now()}-${Math.random()}`, actorId: user.id, actorRole: String(user.role).toUpperCase(),
    action, entityType, entityId: String(entityId), roomId: roomId ?? null, summary, metadata, createdAt: new Date().toISOString() })
}
const mockStayListingRow = (stay) => {
  const booking = mockStayBookings.find((item) => item.bookingId === stay.bookingId)
  const room = mockOperationRooms.find((item) => item.id === stay.roomId)
  return { stayId: stay.id, status: stay.status, bookingId: booking.bookingId, bookingCode: booking.bookingCode,
    roomId: room.id, roomNumber: room.roomNumber, roomName: room.name, floor: room.floor,
    checkInDate: booking.checkInDate,
    checkOutDate: booking.checkOutDate, guests: booking.guests,
    checkedInAt: stay.checkedInAt, checkedOutAt: stay.checkedOutAt, notes: stay.notes,
    totalPrice: booking.totalPrice }
}
if (isMockMode) api.operations = {
  async getMaintenanceRequests(params = {}) {
    const state = ensureMockOperationsState(readMockState())
    return structuredClone(state.maintenanceRequests.filter((item) =>
      (!params.status || item.status === params.status) && (!params.roomId || item.roomId === params.roomId) &&
      (!params.priority || item.priority === params.priority)))
  },
  async createMaintenanceRequest(payload = {}) {
    if (String(getApiSession().user?.role ?? '').toUpperCase() === 'HOUSEKEEPING' && (payload.blockStartDate || payload.blockEndDate)) throw new Error('Bạn không được khóa lịch phòng.')
    const room = mockOperationRooms.find((item) => item.id === payload.roomId)
    if (!room) throw new Error('Không tìm thấy phòng.')
    const request = { id: `mock-maintenance-${Date.now()}`, roomId: room.id, roomNumber: room.roomNumber, roomName: room.name,
      floor: room.floor, title: payload.title, description: payload.description ?? '', priority: payload.priority ?? 'NORMAL', status: 'OPEN',
      blockStartDate: payload.blockStartDate ?? null, blockEndDate: payload.blockEndDate ?? null,
      reportedBy: getApiSession().user?.id ?? 'demo-staff', createdAt: new Date().toISOString() }
    updateMockState((raw) => { const state = ensureMockOperationsState(raw); state.maintenanceRequests.unshift(request)
      appendMockOperationLog(state, { action: 'MAINTENANCE_CREATED', entityType: 'MAINTENANCE_REQUEST', entityId: request.id, roomId: room.id, summary: 'Maintenance request created', metadata: { priority: request.priority } }); return state })
    if (room.maintenanceStatus !== 'IN_PROGRESS') room.maintenanceStatus = 'NEEDED'
    return structuredClone(request)
  },
  async updateMaintenanceRequestStatus(id, { status, blockStartDate, blockEndDate } = {}) {
    let updated
    updateMockState((raw) => { const state = ensureMockOperationsState(raw); const request = state.maintenanceRequests.find((item) => item.id === id)
      if (!request) throw new Error('Không tìm thấy yêu cầu bảo trì.')
      request.status = status
      if (blockStartDate !== undefined) request.blockStartDate = blockStartDate
      if (blockEndDate !== undefined) request.blockEndDate = blockEndDate
      if (status === 'RESOLVED') { request.resolvedBy = getApiSession().user?.id; request.resolvedAt = new Date().toISOString() }
      request.updatedAt = new Date().toISOString(); updated = request
      appendMockOperationLog(state, { action: 'MAINTENANCE_STATUS_UPDATED', entityType: 'MAINTENANCE_REQUEST', entityId: id, roomId: request.roomId, summary: 'Maintenance request status updated', metadata: { status } }); return state })
    const room = mockOperationRooms.find((item) => item.id === updated.roomId)
    const open = readMockState().maintenanceRequests.filter((item) => item.roomId === updated.roomId && ['OPEN', 'IN_PROGRESS'].includes(item.status))
    if (room) room.maintenanceStatus = open.some((item) => item.status === 'IN_PROGRESS') ? 'IN_PROGRESS' : open.length ? 'NEEDED' : 'NONE'
    return structuredClone(updated)
  },
  async getStayRequests(params = {}) {
    const state = ensureMockOperationsState(readMockState())
    return structuredClone(state.stayRequests.filter((item) => (!params.status || item.status === params.status) &&
      (!params.category || item.category === params.category) && (!params.roomId || item.roomId === params.roomId))
      .map(({ userId: _userId, ...safe }) => safe))
  },
  async updateStayRequestStatus(id, { status } = {}) {
    let updated
    updateMockState((raw) => { const state = ensureMockOperationsState(raw); const request = state.stayRequests.find((item) => item.id === id)
      if (!request) throw new Error('Không tìm thấy yêu cầu lưu trú.')
      const allowed = { PENDING: ['IN_PROGRESS', 'CANCELLED'], IN_PROGRESS: ['COMPLETED', 'CANCELLED'] }
      if (!allowed[request.status]?.includes(status)) throw new Error('Trạng thái yêu cầu không hợp lệ.')
      request.status = status; request.handledBy = getApiSession().user?.id; request.handledAt = new Date().toISOString(); updated = request
      appendMockOperationLog(state, { action: 'STAY_REQUEST_STATUS_UPDATED', entityType: 'STAY_REQUEST', entityId: id, roomId: request.roomId, summary: 'Stay request status updated', metadata: { status } }); return state })
    const { userId: _userId, ...safe } = updated
    return structuredClone(safe)
  },
  async getRoomUsageAnalytics(params = {}) {
    const startDate = params.startDate ?? todayISO()
    const endDate = params.endDate ?? addDays(startDate, 30)
    const days = Math.max(1, Math.round((new Date(`${endDate}T00:00:00Z`) - new Date(`${startDate}T00:00:00Z`)) / 86400000))
    const rooms = mockOperationRooms.filter((room) => room.status === 'ACTIVE')
    const occupied = new Set(mockStayRecords.filter((stay) => stay.status === 'CHECKED_IN').map((stay) => stay.roomId))
    const maintenance = new Set(mockOperationRooms.filter((room) => room.status === 'ACTIVE' && room.maintenanceStatus === 'IN_PROGRESS').map((room) => room.id))
    const usedNights = mockStayBookings.reduce((sum, booking) => {
      const from = booking.checkInDate > startDate ? booking.checkInDate : startDate
      const to = booking.checkOutDate < endDate ? booking.checkOutDate : endDate
      return sum + Math.max(0, Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86400000))
    }, 0)
    const group = (field) => Object.values(rooms.reduce((acc, room) => {
      const key = room[field] ?? 'Unassigned'; acc[key] ??= { [field]: room[field] ?? null, activeRooms: 0, usedNights: 0 }
      acc[key].activeRooms += 1
      const bookingNights = mockStayBookings.filter((booking) => booking.roomId === room.id).reduce((sum, booking) => {
        const from = booking.checkInDate > startDate ? booking.checkInDate : startDate; const to = booking.checkOutDate < endDate ? booking.checkOutDate : endDate
        return sum + Math.max(0, Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86400000))
      }, 0); acc[key].usedNights += bookingNights; return acc
    }, {}))
    return { startDate, endDate, activeRooms: rooms.length, occupiedRooms: occupied.size,
      vacantRooms: rooms.filter((room) => !occupied.has(room.id) && !maintenance.has(room.id)).length, maintenanceRooms: maintenance.size,
      totalUsedNights: usedNights, occupancyRate: rooms.length ? Number((usedNights * 100 / (rooms.length * days)).toFixed(2)) : 0,
      byFloor: group('floor'), byRoomType: group('roomType') }
  },
  async getOperationLogs(params = {}) {
    const state = ensureMockOperationsState(readMockState())
    const filtered = state.operationLogs.filter((item) => (!params.action || item.action === params.action) &&
      (!params.entityType || item.entityType === params.entityType) && (!params.roomId || item.roomId === params.roomId) &&
      (!params.startDate || item.createdAt.slice(0, 10) >= params.startDate) && (!params.endDate || item.createdAt.slice(0, 10) <= params.endDate))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const page = Number(params.page ?? 1); const limit = Number(params.limit ?? 20); const start = (page - 1) * limit
    return { data: structuredClone(filtered.slice(start, start + limit)), meta: { page, limit, total: filtered.length } }
  },
  async createWalkInBooking(payload = {}) {
    const room = mockOperationRooms.find((item) => item.id === payload.roomId && item.status === 'ACTIVE')
    if (!room) throw new Error('Không tìm thấy phòng đang hoạt động.')
    if (Number(payload.guests) > room.capacity) throw new Error('Số khách vượt quá sức chứa của phòng.')
    const nights = Math.round((new Date(`${payload.checkOutDate}T00:00:00Z`) - new Date(`${payload.checkInDate}T00:00:00Z`)) / 86400000)
    if (nights < 1) throw new Error('Ngày trả phòng phải sau ngày nhận phòng.')
    if (mockStayBookings.some((item) => item.roomId === room.id && item.checkInDate < payload.checkOutDate && payload.checkInDate < item.checkOutDate)) throw new Error('Phòng đã được đặt trong khoảng thời gian này.')
    if (payload.checkInNow && (payload.checkInDate !== todayISO() || room.maintenanceStatus === 'IN_PROGRESS' || !['CLEAN', 'INSPECTED'].includes(room.housekeepingStatus))) throw new Error('Phòng chưa sẵn sàng để check-in ngay.')
    const booking = { bookingId: `mock-booking-${Date.now()}`, bookingCode: `BK-WALKIN-${Date.now()}`, roomId: room.id,
      roomNumber: room.roomNumber, roomName: room.name, floor: room.floor, checkInDate: payload.checkInDate,
      checkOutDate: payload.checkOutDate, guests: Number(payload.guests), totalPrice: (room.pricePerNight ?? 1200000) * nights }
    mockStayBookings.push(booking)
    let stay = null
    if (payload.checkInNow) {
      stay = { id: `mock-stay-${Date.now()}`, bookingId: booking.bookingId, roomId: room.id, status: 'CHECKED_IN',
        checkedInAt: new Date().toISOString(), checkedOutAt: null, notes: payload.notes ?? '' }
      mockStayRecords.push(stay); room.occupancyStatus = 'OCCUPIED'
    }
    return structuredClone({ booking, stay, replayed: false })
  },
  async transferStayRoom(stayId, payload = {}) {
    const stay = mockStayRecords.find((item) => item.id === stayId)
    if (!stay || stay.status !== 'CHECKED_IN') throw new Error('Không tìm thấy kỳ lưu trú đang hoạt động.')
    if (stay.roomId === payload.targetRoomId) throw new Error('Phòng đích phải khác phòng hiện tại.')
    const booking = mockStayBookings.find((item) => item.bookingId === stay.bookingId)
    const oldRoom = mockOperationRooms.find((item) => item.id === stay.roomId)
    const target = mockOperationRooms.find((item) => item.id === payload.targetRoomId && item.status === 'ACTIVE')
    if (!target || target.capacity < booking.guests || target.maintenanceStatus === 'IN_PROGRESS' || !['CLEAN', 'INSPECTED'].includes(target.housekeepingStatus)) throw new Error('Phòng đích không sẵn sàng.')
    if (mockStayBookings.some((item) => item.roomId === target.id && item.bookingId !== booking.bookingId && item.checkInDate < booking.checkOutDate && booking.checkInDate < item.checkOutDate)) throw new Error('Phòng đích đã được đặt trong khoảng thời gian này.')
    const oldRoomId = stay.roomId; stay.roomId = target.id; stay.notes = [stay.notes, `Chuyển phòng: ${payload.reason}`].filter(Boolean).join('\n')
    Object.assign(booking, { roomId: target.id, roomNumber: target.roomNumber, roomName: target.name, floor: target.floor })
    oldRoom.housekeepingStatus = 'DIRTY'; oldRoom.occupancyStatus = 'VACANT'; target.occupancyStatus = 'OCCUPIED'
    const housekeepingTask = { id: `mock-task-${Date.now()}`, roomId: oldRoom.id, roomNumber: oldRoom.roomNumber,
      roomName: oldRoom.name, stayId: stay.id, taskType: 'CHECKOUT_CLEAN', priority: 'HIGH', status: 'PENDING', createdBy: getApiSession().user?.id }
    mockOperationsTasks.push(housekeepingTask)
    return structuredClone({ stay, oldRoomId, targetRoomId: target.id, housekeepingTask })
  },
  async getReceptionOverview(params = {}) {
    const date = params.date ?? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
    return { date, arrivalsToday: [], departuresToday: [], pendingBookings: [], inHouseCount: 0,
      arrivalCount: 0, departureCount: 0, pendingBookingCount: 0 }
  },
  async getHousekeepingTasks(params = {}) {
    const userId = getApiSession().user?.id
    return structuredClone(mockOperationsTasks.filter((task) =>
      (!params.mine || task.assignedTo === userId) &&
      (!params.status || task.status === params.status) &&
      (!params.taskType || task.taskType === params.taskType) &&
      (!params.priority || task.priority === params.priority) &&
      (!params.roomId || task.roomId === params.roomId) &&
      (!params.assignedTo || (params.assignedTo === 'UNASSIGNED' ? !task.assignedTo : task.assignedTo === params.assignedTo))))
  },
  async getHousekeepingStaff() {
    const role = String(getApiSession().user?.role ?? '').toUpperCase()
    if (!['MANAGER', 'ADMIN'].includes(role)) {
      throw new Error('Bạn không có quyền xem danh sách nhân viên buồng phòng.')
    }
    const state = readMockState()
    return structuredClone(
      (state.users ?? [])
        .filter((item) => String(item.status ?? '').toUpperCase() === 'ACTIVE' && String(item.role ?? '').toUpperCase() === 'HOUSEKEEPING')
        .map((item) => ({ id: item.id, fullName: item.fullName, role: 'HOUSEKEEPING' })),
    )
  },
  async createHousekeepingTask(payload = {}) {
    const room = mockOperationRooms.find((item) => item.id === payload.roomId)
    if (!room) throw new Error('Không tìm thấy phòng.')
    const task = { id: `mock-task-${Date.now()}`, roomId: room.id, roomNumber: room.roomNumber,
      roomName: room.name, floor: room.floor, stayId: null, taskType: payload.taskType ?? 'STAY_OVER',
      priority: payload.priority ?? 'NORMAL', status: 'PENDING', assignedTo: payload.assignedTo || null,
      dueAt: payload.dueAt ?? null, notes: payload.notes ?? '', createdBy: getApiSession().user?.id,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    mockOperationsTasks.push(task)
    return structuredClone(task)
  },
  async assignHousekeepingTask(taskId, payload = {}) {
    const task = mockOperationsTasks.find((item) => item.id === taskId)
    if (!task) throw new Error('Không tìm thấy nhiệm vụ buồng phòng.')
    if (['COMPLETED', 'CANCELLED'].includes(task.status)) throw new Error('Không thể phân công lại nhiệm vụ đã đóng.')
    if (Object.hasOwn(payload, 'assignedTo')) task.assignedTo = payload.assignedTo || null
    if (Object.hasOwn(payload, 'priority')) task.priority = payload.priority
    if (Object.hasOwn(payload, 'dueAt')) task.dueAt = payload.dueAt
    if (Object.hasOwn(payload, 'notes')) task.notes = payload.notes ?? ''
    task.updatedAt = new Date().toISOString()
    return structuredClone(task)
  },
  async updateHousekeepingTaskStatus(taskId, { status } = {}) {
    const task = mockOperationsTasks.find((item) => item.id === taskId)
    if (!task) throw new Error('Không tìm thấy nhiệm vụ buồng phòng.')
    const transitions = { PENDING: ['IN_PROGRESS', 'CANCELLED'], IN_PROGRESS: ['COMPLETED', 'CANCELLED'] }
    if (!transitions[task.status]?.includes(status)) throw new Error('Trạng thái nhiệm vụ không hợp lệ.')
    const previousStatus = task.status
    task.status = status
    if (status === 'IN_PROGRESS') { task.assignedTo ??= getApiSession().user?.id; task.startedAt = new Date().toISOString() }
    if (status === 'COMPLETED') task.completedAt = new Date().toISOString()
    if (status === 'CANCELLED' && previousStatus === 'IN_PROGRESS' && !mockOperationsTasks.some((item) => item.id !== taskId && item.roomId === task.roomId && item.status === 'IN_PROGRESS')) {
      const room = mockOperationRooms.find((item) => item.id === task.roomId)
      if (room) room.housekeepingStatus = 'DIRTY'
    }
    task.updatedAt = new Date().toISOString()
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
    const rows = mockStayBookings.map((booking) => {
      const stay = [...mockStayRecords].reverse().find((item) => item.bookingId === booking.bookingId)
      const room = mockOperationRooms.find((item) => item.id === booking.roomId)
      return { bookingId: booking.bookingId, bookingCode: booking.bookingCode, roomId: booking.roomId,
        roomNumber: booking.roomNumber, roomName: booking.roomName, floor: booking.floor,
        checkInDate: booking.checkInDate,
        checkOutDate: booking.checkOutDate, guests: booking.guests,
        stayId: stay?.id ?? null, stayStatus: stay?.status ?? null,
        housekeepingStatus: room.housekeepingStatus, maintenanceStatus: room.maintenanceStatus }
    }).filter((row) => row.checkInDate === date &&
      (!search || row.bookingCode.toLowerCase().includes(search) || row.roomNumber.toLowerCase().includes(search)) &&
      (params.status === undefined || params.status === 'ALL' || (params.status === 'CHECKED_IN' ? row.stayStatus === 'CHECKED_IN' : !row.stayId)))
    return structuredClone(rows)
  },
  async getOperationsDepartures(params = {}) {
    const date = params.date ?? todayISO()
    const search = String(params.search ?? '').toLowerCase()
    const rows = mockStayRecords.filter((stay) => stay.status === 'CHECKED_IN').map((stay) => mockStayListingRow(stay))
      .filter((row) => row.checkOutDate <= date)
      .map((row) => ({ ...row, isOverdue: row.checkOutDate < date }))
      .filter((row) => (!search || row.bookingCode.toLowerCase().includes(search) || row.roomNumber.toLowerCase().includes(search)) &&
      (params.overdueOnly !== true || row.isOverdue))
    return structuredClone(rows)
  },
  async checkInStay(payload = {}) {
    const code = payload.bookingCode ?? String(payload.qrCode ?? '').replace(/^CLOUDSTAY:/i, '').trim()
    const booking = mockStayBookings.find((item) => item.bookingId === payload.bookingId || item.bookingCode.toUpperCase() === code.toUpperCase())
    if (!booking) throw new Error('Không tìm thấy booking.')
    if (mockStayRecords.some((stay) => stay.bookingId === booking.bookingId)) throw new Error('Booking này đã có kỳ lưu trú.')
    if (booking.checkInDate > todayISO() || booking.checkOutDate <= todayISO()) throw new Error('Booking nằm ngoài thời hạn check-in.')
    const room = mockOperationRooms.find((item) => item.id === booking.roomId)
    if (room.maintenanceStatus === 'IN_PROGRESS' || ['DIRTY', 'CLEANING'].includes(room.housekeepingStatus)) throw new Error('Phòng chưa sẵn sàng hoặc đang được bảo trì.')
    const stay = { id: `mock-stay-${Date.now()}`, bookingId: booking.bookingId, roomId: booking.roomId,
      status: 'CHECKED_IN', checkedInAt: new Date().toISOString(), checkedOutAt: null, notes: payload.notes ?? '' }
    mockStayRecords.push(stay); room.occupancyStatus = 'OCCUPIED'
    return structuredClone({ stay, bookingCode: booking.bookingCode, roomNumber: booking.roomNumber, roomName: booking.roomName })
  },
  async checkOutStay(stayId, payload = {}) {
    const stay = mockStayRecords.find((item) => item.id === stayId)
    if (!stay) throw new Error('Không tìm thấy kỳ lưu trú.')
    if (stay.status !== 'CHECKED_IN') throw new Error('Kỳ lưu trú không ở trạng thái CHECKED_IN.')
    stay.status = 'CHECKED_OUT'; stay.checkedOutAt = new Date().toISOString()
    if (payload.notes !== undefined) stay.notes = payload.notes
    const room = mockOperationRooms.find((item) => item.id === stay.roomId)
    room.housekeepingStatus = 'DIRTY'; room.occupancyStatus = 'VACANT'
    const housekeepingTask = { id: `mock-task-${Date.now()}`, roomId: room.id, roomNumber: room.roomNumber,
      roomName: room.name, stayId: stay.id, taskType: 'CHECKOUT_CLEAN', priority: 'HIGH', status: 'PENDING',
      createdBy: getApiSession().user?.id, createdAt: new Date().toISOString() }
    mockOperationsTasks.push(housekeepingTask)
    const booking = mockStayBookings.find((item) => item.bookingId === stay.bookingId)
    return structuredClone({ stay, housekeepingTask, totalPrice: booking.totalPrice })
  },
  async getOperationsStays(params = {}) {
    const search = String(params.search ?? '').toLowerCase()
    return structuredClone(mockStayRecords.map((stay) => mockStayListingRow(stay)).filter((row) =>
      (params.status === undefined || params.status === 'ALL' || row.status === params.status) &&
      (params.floor === undefined || row.floor === Number(params.floor)) &&
      (!search || row.bookingCode.toLowerCase().includes(search) || row.roomNumber.toLowerCase().includes(search))))
  },
}

if (isMockMode) updateMockState((state) => ensureMockOperationsState(state))

export function resetMockDemo() {
  mockOperationsTasks.splice(0, mockOperationsTasks.length, ...structuredClone(initialMockOperationsState.tasks))
  mockOperationRooms.splice(0, mockOperationRooms.length, ...structuredClone(initialMockOperationsState.rooms))
  mockStayRecords.splice(0, mockStayRecords.length, ...structuredClone(initialMockOperationsState.stays))
  mockStayBookings.splice(0, mockStayBookings.length, ...structuredClone(initialMockOperationsState.bookings))
  const state = resetMockApi()
  updateMockState((current) => ensureMockOperationsState(current))
  return state
}

export { ApiError, getErrorMessage } from './errors'
