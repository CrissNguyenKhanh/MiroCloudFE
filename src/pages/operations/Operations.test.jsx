import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeAppLanguage } from '../../i18n'
import { OperationsRoute } from '../../routes/ProtectedRoute'
import OperationsLayout from '../../layouts/OperationsLayout'
import OperationsDashboardPage from './OperationsDashboardPage'
import OperationsRoomMapPage from './OperationsRoomMapPage'
import OperationsCalendarPage from './OperationsCalendarPage'
import OperationsFrontDeskPage from './OperationsFrontDeskPage'
import OperationsStaysPage from './OperationsStaysPage'
import OperationsMaintenancePage from './OperationsMaintenancePage'
import OperationsStayRequestsPage from './OperationsStayRequestsPage'
import OperationsAnalyticsPage from './OperationsAnalyticsPage'
import OperationsLogsPage from './OperationsLogsPage'
import { addDays, todayISO } from '../../utils/date'

const mocks = vi.hoisted(() => ({
  auth: { isAuthenticated: true, isOperationsStaff: true, isInitializing: false, restoreError: '', retrySession: vi.fn(), user: { id: 'staff-1', role: 'RECEPTIONIST', fullName: 'Test Staff' }, logout: vi.fn() },
  showToast: vi.fn(), overview: vi.fn(), tasks: vi.fn(), housekeepingStaff: vi.fn(), createTask: vi.fn(), assignTask: vi.fn(), update: vi.fn(), rooms: vi.fn(), roomUpdate: vi.fn(), calendar: vi.fn(), arrivals: vi.fn(), departures: vi.fn(), checkIn: vi.fn(), checkOut: vi.fn(), stays: vi.fn(), maintenance: vi.fn(), stayRequests: vi.fn(), analytics: vi.fn(), logs: vi.fn(), adminListUsers: vi.fn(),
}))
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => mocks.auth }))
vi.mock('../../contexts/ToastContext', () => ({ useToast: () => ({ showToast: mocks.showToast }) }))
vi.mock('../../api', () => ({ api: { identity: { adminListUsers: mocks.adminListUsers }, operations: { getReceptionOverview: mocks.overview, getHousekeepingTasks: mocks.tasks, getHousekeepingStaff: mocks.housekeepingStaff, createHousekeepingTask: mocks.createTask, assignHousekeepingTask: mocks.assignTask, updateHousekeepingTaskStatus: mocks.update, getOperationRooms: mocks.rooms, updateRoomOperationStatus: mocks.roomUpdate, getOperationsCalendar: mocks.calendar, getOperationsArrivals: mocks.arrivals, getOperationsDepartures: mocks.departures, checkInStay: mocks.checkIn, checkOutStay: mocks.checkOut, getOperationsStays: mocks.stays, getMaintenanceRequests: mocks.maintenance, getStayRequests: mocks.stayRequests, getRoomUsageAnalytics: mocks.analytics, getOperationLogs: mocks.logs } }, getErrorMessage: (error) => error.message }))

function tree(path = '/operations', content = <OperationsDashboardPage />) {
  return <MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/operations" element={<OperationsRoute><OperationsLayout /></OperationsRoute>}>
      <Route index element={content} /><Route path="housekeeping" element={content} />
      <Route path="rooms" element={<OperationsRoomMapPage />} />
      <Route path="calendar" element={<OperationsCalendarPage />} />
      <Route path="front-desk" element={<OperationsFrontDeskPage />} />
      <Route path="stays" element={<OperationsStaysPage />} />
      <Route path="maintenance" element={<OperationsMaintenancePage />} />
      <Route path="requests" element={<OperationsStayRequestsPage />} />
      <Route path="analytics" element={<OperationsAnalyticsPage />} />
      <Route path="logs" element={<OperationsLogsPage />} />
    </Route>
    <Route path="/login" element={<p>Login page</p>} /><Route path="/forbidden" element={<p>Forbidden page</p>} />
  </Routes></MemoryRouter>
}
const emptyOverview = { date: '2026-12-06', arrivalsToday: [], departuresToday: [], pendingBookings: [], inHouseCount: 0, arrivalCount: 0, departureCount: 0, pendingBookingCount: 0 }

describe('Operations portal', () => {
  beforeEach(async () => {
    await changeAppLanguage('vi', { persist: false })
    mocks.auth = { ...mocks.auth, isAuthenticated: true, isOperationsStaff: true, isInitializing: false, restoreError: '', user: { id: 'staff-1', role: 'RECEPTIONIST', fullName: 'Test Staff' } }
    mocks.overview.mockReset().mockResolvedValue(emptyOverview)
    mocks.tasks.mockReset().mockResolvedValue([])
    mocks.housekeepingStaff.mockReset().mockResolvedValue([])
    mocks.createTask.mockReset().mockResolvedValue({ id: 'task-new', status: 'PENDING' })
    mocks.assignTask.mockReset().mockResolvedValue({ id: 'task-1', status: 'PENDING' })
    mocks.update.mockReset().mockResolvedValue({ status: 'IN_PROGRESS' })
    mocks.rooms.mockReset().mockResolvedValue({
      floors: [1, 2],
      rooms: [
        { id: 'room-101', roomNumber: '101', name: 'Garden', roomType: 'deluxe', floor: 1, capacity: 2, status: 'ACTIVE', housekeepingStatus: 'CLEAN', maintenanceStatus: 'NONE', occupancyStatus: 'VACANT', bookingCode: 'BK-101' },
        { id: 'room-201', roomNumber: '201', name: 'River View', roomType: 'suite', floor: 2, capacity: 3, status: 'ACTIVE', housekeepingStatus: 'DIRTY', maintenanceStatus: 'NEEDED', occupancyStatus: 'ARRIVING_TODAY' },
      ],
      summary: { totalRooms: 2, byOccupancy: { VACANT: 1, ARRIVING_TODAY: 1 }, byHousekeepingStatus: {}, byMaintenanceStatus: {} },
    })
    mocks.roomUpdate.mockReset().mockImplementation(async (_id, payload) => payload)
    mocks.calendar.mockReset().mockResolvedValue({
      startDate: todayISO(), endDate: addDays(todayISO(), 7), floors: [1, 2], roomTypes: ['deluxe'],
      rooms: [{ id: 'room-101', roomNumber: '101', name: 'Garden', roomType: 'deluxe', floor: 1, capacity: 2,
        bookings: [{ bookingId: 'booking-1', bookingCode: 'BK-101', checkInDate: addDays(todayISO(), 1), checkOutDate: addDays(todayISO(), 3), guests: 2, stayStatus: 'NOT_CHECKED_IN' }] }],
    })
    mocks.arrivals.mockReset().mockResolvedValue([{ bookingId: 'booking-1', bookingCode: 'BK-101', roomNumber: '101', roomName: 'Garden', floor: 1, checkInDate: todayISO(), checkOutDate: addDays(todayISO(), 2), guests: 2, stayId: null, stayStatus: null, housekeepingStatus: 'CLEAN', maintenanceStatus: 'NONE' }])
    mocks.departures.mockReset().mockResolvedValue([{ stayId: 'stay-1', bookingId: 'booking-2', bookingCode: 'BK-201', roomNumber: '201', roomName: 'River View', floor: 2, checkInDate: addDays(todayISO(), -2), checkOutDate: addDays(todayISO(), -1), checkedInAt: `${addDays(todayISO(), -2)}T14:00:00+07:00`, guests: 2, totalPrice: 3200000, isOverdue: true }])
    mocks.checkIn.mockReset().mockResolvedValue({ stay: { id: 'stay-new', status: 'CHECKED_IN' }, bookingCode: 'BK-DEMO-101', roomNumber: '101', roomName: 'Deluxe Garden' })
    mocks.checkOut.mockReset().mockResolvedValue({ stay: { status: 'CHECKED_OUT' }, housekeepingTask: { id: 'clean-task-1' }, totalPrice: 2400000 })
    mocks.stays.mockReset().mockResolvedValue([])
    mocks.maintenance.mockReset().mockResolvedValue([])
    mocks.stayRequests.mockReset().mockResolvedValue([])
    mocks.analytics.mockReset().mockResolvedValue({ activeRooms: 2, occupiedRooms: 1, vacantRooms: 1, maintenanceRooms: 0, totalUsedNights: 5, occupancyRate: 50, byFloor: [{ floor: 1, activeRooms: 2, usedNights: 5 }], byRoomType: [{ roomType: 'deluxe', activeRooms: 2, usedNights: 5 }] })
    mocks.logs.mockReset().mockResolvedValue({ data: [], meta: { total: 0, page: 1, limit: 20 } })
    mocks.adminListUsers.mockReset().mockResolvedValue({ data: [] })
    mocks.showToast.mockReset()
  })

  it('redirects signed out and unauthorized users through the operations guard', () => {
    mocks.auth.isAuthenticated = false
    const signedOut = render(tree('/operations', <p>Private operations</p>))
    expect(screen.getByText('Login page')).toBeInTheDocument()
    signedOut.unmount()
    mocks.auth.isAuthenticated = true; mocks.auth.isOperationsStaff = false
    render(tree('/operations', <p>Private operations</p>))
    expect(screen.getByText('Forbidden page')).toBeInTheDocument()
  })

  it.each([
    ['RECEPTIONIST', ['Sơ đồ phòng', 'Tổng quan lễ tân', 'Lịch đặt phòng', 'Khách đến & trả phòng', 'Khách đang lưu trú', 'Bảo trì phòng', 'Yêu cầu lưu trú', 'Thống kê sử dụng']],
    ['HOUSEKEEPING', ['Sơ đồ phòng', 'Nhiệm vụ buồng phòng', 'Bảo trì phòng', 'Yêu cầu lưu trú']],
    ['MANAGER', ['Sơ đồ phòng', 'Tổng quan lễ tân', 'Lịch đặt phòng', 'Khách đến & trả phòng', 'Khách đang lưu trú', 'Nhiệm vụ buồng phòng', 'Bảo trì phòng', 'Yêu cầu lưu trú', 'Thống kê sử dụng', 'Lịch sử vận hành']],
    ['ADMIN', ['Sơ đồ phòng', 'Tổng quan lễ tân', 'Lịch đặt phòng', 'Khách đến & trả phòng', 'Khách đang lưu trú', 'Nhiệm vụ buồng phòng', 'Bảo trì phòng', 'Yêu cầu lưu trú', 'Thống kê sử dụng', 'Lịch sử vận hành']],
  ])('shows the shared sidebar links for %s', (role, expectedOpsLabels) => {
    mocks.auth.user = { ...mocks.auth.user, role }
    render(tree('/operations', <p>Portal content</p>))
    const nav = screen.getByRole('navigation', { name: 'Điều hướng vận hành' })
    const linkLabels = within(nav).getAllByRole('link').map((link) => link.textContent.trim())
    for (const label of expectedOpsLabels) {
      expect(linkLabels).toContain(label)
    }
    if (role === 'HOUSEKEEPING') {
      expect(linkLabels).not.toContain('Tổng quan lễ tân')
      expect(linkLabels).not.toContain('Lịch sử vận hành')
    }
    if (role === 'RECEPTIONIST') {
      expect(linkLabels).not.toContain('Nhiệm vụ buồng phòng')
      expect(linkLabels).not.toContain('Lịch sử vận hành')
    }
  })

  it('renders reception loading, empty, and error states', async () => {
    let resolveOverview
    mocks.overview.mockReturnValueOnce(new Promise((resolve) => { resolveOverview = resolve }))
    const view = render(tree())
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải dữ liệu vận hành')
    resolveOverview(emptyOverview)
    expect(await screen.findByRole('heading', { name: 'Tổng quan lễ tân' })).toBeInTheDocument()
    expect(screen.getByText('Không có khách đến hôm nay.')).toBeInTheDocument()
    view.unmount()
    mocks.overview.mockRejectedValueOnce(new Error('Could not load'))
    render(tree())
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load')
  })

  it('navigates from housekeeping management to the reception overview', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'MANAGER' }
    mocks.overview.mockResolvedValue(emptyOverview)
    render(tree('/operations/housekeeping'))
    expect(await screen.findByRole('heading', { name: 'Nhiệm vụ buồng phòng' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Tổng quan lễ tân' }))
    expect(await screen.findByRole('heading', { name: 'Tổng quan lễ tân' })).toBeInTheDocument()
    expect(mocks.overview).toHaveBeenCalled()
  })

  it('shows housekeeping empty state and starts an assigned task', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'HOUSEKEEPING' }
    const pendingTask = { id: 'task-1', status: 'PENDING', roomNumber: '204', roomName: 'Deluxe', taskType: 'CHECKOUT_CLEAN', priority: 'HIGH' }
    mocks.tasks.mockResolvedValueOnce([]).mockResolvedValueOnce([pendingTask]).mockResolvedValueOnce([{ ...pendingTask, status: 'IN_PROGRESS' }])
    const view = render(tree('/operations/housekeeping'))
    expect(await screen.findByText('Chưa có nhiệm vụ')).toBeInTheDocument()
    view.unmount()
    render(tree('/operations/housekeeping'))
    fireEvent.click(await screen.findByRole('button', { name: 'Bắt đầu dọn' }))
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith('task-1', { status: 'IN_PROGRESS' }))
    const taskRow = screen.getByText('204 · Deluxe').closest('tr')
    expect(await within(taskRow).findByRole('button', { name: 'Hoàn tất' })).toBeInTheDocument()
    expect(within(taskRow).queryByRole('button', { name: 'Bắt đầu dọn' })).toBeNull()
  })

  it('reloads the selected status filter after a housekeeping task changes status', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'HOUSEKEEPING' }
    const pendingTask = { id: 'task-filtered', status: 'PENDING', roomNumber: '205', roomName: 'Suite', taskType: 'STAY_OVER', priority: 'NORMAL' }
    mocks.tasks.mockResolvedValueOnce([pendingTask]).mockResolvedValueOnce([pendingTask]).mockResolvedValueOnce([])
    render(tree('/operations/housekeeping'))
    fireEvent.change(await screen.findByLabelText('Lọc trạng thái nhiệm vụ'), { target: { value: 'PENDING' } })
    await waitFor(() => expect(mocks.tasks).toHaveBeenLastCalledWith({ mine: true, status: 'PENDING' }))
    const taskRow = await screen.findByText('205 · Suite').then((node) => node.closest('tr'))
    fireEvent.click(within(taskRow).getByRole('button', { name: 'Bắt đầu dọn' }))
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith('task-filtered', { status: 'IN_PROGRESS' }))
    await waitFor(() => expect(mocks.tasks).toHaveBeenLastCalledWith({ mine: true, status: 'PENDING' }))
    expect(await screen.findByText('Chưa có nhiệm vụ')).toBeInTheDocument()
    expect(screen.queryByText('205 · Suite')).not.toBeInTheDocument()
  })

  it('lets managers create a housekeeping task with its room and work details', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'MANAGER' }
    render(tree('/operations/housekeeping'))
    fireEvent.click(await screen.findByRole('button', { name: 'Tạo nhiệm vụ' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Phòng'), { target: { value: 'room-101' } })
    fireEvent.change(within(dialog).getByLabelText('Loại công việc'), { target: { value: 'DEEP_CLEAN' } })
    fireEvent.change(within(dialog).getByLabelText('Độ ưu tiên'), { target: { value: 'URGENT' } })
    fireEvent.change(within(dialog).getByLabelText('Chọn nhân viên phụ trách'), { target: { value: 'staff-1' } })
    fireEvent.change(within(dialog).getByLabelText('Ghi chú'), { target: { value: 'Kiểm tra phòng sau sửa chữa' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tạo nhiệm vụ' }))
    await waitFor(() => expect(mocks.createTask).toHaveBeenCalledWith({ roomId: 'room-101', taskType: 'DEEP_CLEAN', priority: 'URGENT', assignedTo: 'staff-1', dueAt: null, notes: 'Kiểm tra phòng sau sửa chữa' }))
  })

  it('lets managers filter and assign housekeeping work by priority and active housekeeping staff', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'MANAGER' }
    mocks.housekeepingStaff.mockResolvedValue([
      { id: 'staff-9', fullName: 'Lan Buồng phòng', role: 'HOUSEKEEPING' },
      { id: 'staff-10', fullName: 'Minh Buồng phòng', role: 'HOUSEKEEPING' },
    ])
    mocks.tasks.mockResolvedValue([{ id: 'task-1', roomId: 'room-101', roomNumber: '101', roomName: 'Garden', floor: 1, status: 'PENDING', taskType: 'STAY_OVER', priority: 'NORMAL', assignedTo: null }])
    render(tree('/operations/housekeeping'))
    await screen.findByText('101 · Garden · tầng 1')
    expect(mocks.housekeepingStaff).toHaveBeenCalled()
    expect(mocks.adminListUsers).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Lọc độ ưu tiên'), { target: { value: 'HIGH' } })
    await waitFor(() => expect(mocks.tasks).toHaveBeenLastCalledWith({ priority: 'HIGH' }))
    fireEvent.change(screen.getByLabelText('Lọc người được giao'), { target: { value: 'UNASSIGNED' } })
    await waitFor(() => expect(mocks.tasks).toHaveBeenLastCalledWith({ priority: 'HIGH', assignedTo: 'UNASSIGNED' }))
    const row = await screen.findByText('101 · Garden · tầng 1').then((node) => node.closest('tr'))
    fireEvent.click(within(row).getByRole('button', { name: 'Phân công' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('option', { name: /Lan Buồng phòng/ })).toBeInTheDocument()
    expect(within(dialog).getByRole('option', { name: /Minh Buồng phòng/ })).toBeInTheDocument()
    fireEvent.change(within(dialog).getByLabelText('Chọn nhân viên phụ trách'), { target: { value: 'staff-9' } })
    fireEvent.change(within(dialog).getByLabelText('Độ ưu tiên'), { target: { value: 'URGENT' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu phân công' }))
    await waitFor(() => expect(mocks.assignTask).toHaveBeenCalledWith('task-1', { assignedTo: 'staff-9', priority: 'URGENT' }))
  })

  it('loads active housekeeping staff via operations endpoint for both MANAGER and ADMIN without calling adminListUsers', async () => {
    mocks.housekeepingStaff.mockResolvedValue([
      { id: 'hk-1', fullName: 'Housekeeping One', role: 'HOUSEKEEPING' },
    ])
    mocks.auth.user = { ...mocks.auth.user, role: 'MANAGER' }
    const managerView = render(tree('/operations/housekeeping'))
    await screen.findByText('Chưa có nhiệm vụ')
    expect(mocks.housekeepingStaff).toHaveBeenCalledTimes(1)
    expect(mocks.adminListUsers).not.toHaveBeenCalled()
    managerView.unmount()

    mocks.auth.user = { ...mocks.auth.user, role: 'ADMIN' }
    render(tree('/operations/housekeeping'))
    await screen.findByText('Chưa có nhiệm vụ')
    expect(mocks.housekeepingStaff).toHaveBeenCalledTimes(2)
    expect(mocks.adminListUsers).not.toHaveBeenCalled()
  })

  it('keeps manager task controls hidden from housekeeping staff', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'HOUSEKEEPING' }
    mocks.tasks.mockResolvedValue([{ id: 'task-1', status: 'PENDING', roomNumber: '204', roomName: 'Deluxe', taskType: 'CHECKOUT_CLEAN', priority: 'HIGH' }])
    render(tree('/operations/housekeeping'))
    await screen.findByText('204 · Deluxe')
    expect(screen.queryByRole('button', { name: 'Tạo nhiệm vụ' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Phân công' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hủy' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Nhiệm vụ của tôi')).toBeChecked()
  })

  it('renders housekeeping loading and error states', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'HOUSEKEEPING' }
    let rejectTasks
    mocks.tasks.mockReturnValueOnce(new Promise((_resolve, reject) => { rejectTasks = reject }))
    const view = render(tree('/operations/housekeeping'))
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải dữ liệu vận hành')
    rejectTasks(new Error('Tasks unavailable'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Tasks unavailable')
    view.unmount()
  })

  it('groups rooms by floor, applies filters, and keeps receptionist controls read only', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'RECEPTIONIST' }
    render(tree('/operations/rooms'))
    expect(await screen.findByRole('heading', { name: /Tầng 1/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Tầng 2/ })).toBeInTheDocument()
    expect(within(screen.getByText('201').closest('article')).getByText('Sắp đến')).toBeInTheDocument()
    expect(screen.queryByLabelText('Vệ sinh phòng 101')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Lọc theo tầng'), { target: { value: '2' } })
    await waitFor(() => expect(mocks.rooms).toHaveBeenLastCalledWith({ floor: '2' }))
  })

  it('allows housekeeping to update cleanliness and restricts maintenance controls', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'HOUSEKEEPING' }
    render(tree('/operations/rooms'))
    const housekeeping = await screen.findByLabelText('Vệ sinh phòng 101')
    fireEvent.change(housekeeping, { target: { value: 'DIRTY' } })
    await waitFor(() => expect(mocks.roomUpdate).toHaveBeenCalledWith('room-101', { housekeepingStatus: 'DIRTY' }))
    expect(screen.queryByRole('button', { name: 'Báo bảo trì' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Bảo trì phòng 101')).not.toBeInTheDocument()
  })

  it('allows managers to update maintenance status', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'MANAGER' }
    render(tree('/operations/rooms'))
    fireEvent.change(await screen.findByLabelText('Bảo trì phòng 101'), { target: { value: 'IN_PROGRESS' } })
    await waitFor(() => expect(mocks.roomUpdate).toHaveBeenCalledWith('room-101', { maintenanceStatus: 'IN_PROGRESS' }))
  })

  it('renders the room calendar, navigates weeks, and opens a booking detail panel', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'RECEPTIONIST' }
    render(tree('/operations/calendar'))
    const [booking] = await screen.findAllByRole('button', { name: /BK-101/ })
    expect(mocks.calendar).toHaveBeenCalledWith({ startDate: todayISO(), endDate: addDays(todayISO(), 7) })
    booking.focus()
    fireEvent.click(booking)
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('BK-101')
    expect(dialog).toHaveTextContent('Chưa check-in')
    expect(dialog).toContainElement(document.activeElement)
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(dialog).toContainElement(document.activeElement)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(booking).toHaveFocus()
    fireEvent.click(screen.getByRole('button', { name: 'Tuần sau' }))
    await waitFor(() => expect(mocks.calendar).toHaveBeenLastCalledWith({ startDate: addDays(todayISO(), 7), endDate: addDays(todayISO(), 14) }))
  })

  it('does not show the previous floor calendar after the newly selected floor request fails', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'RECEPTIONIST' }
    const roomOneCalendar = {
      floors: [1, 2], roomTypes: ['deluxe'],
      rooms: [{ id: 'room-floor-1', roomNumber: '101', name: 'Floor One Room', roomType: 'deluxe', floor: 1, bookings: [] }],
    }
    mocks.calendar.mockReset()
      .mockResolvedValueOnce(roomOneCalendar)
      .mockResolvedValueOnce(roomOneCalendar)
      .mockRejectedValueOnce(new Error('Floor 2 unavailable'))
    render(tree('/operations/calendar'))
    expect(await screen.findByText('Floor One Room')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Lọc lịch theo tầng'), { target: { value: '1' } })
    await waitFor(() => expect(mocks.calendar).toHaveBeenLastCalledWith({ startDate: todayISO(), endDate: addDays(todayISO(), 7), floor: '1' }))
    expect(await screen.findByText('Floor One Room')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Lọc lịch theo tầng'), { target: { value: '2' } })
    expect(await screen.findByRole('alert')).toHaveTextContent('Floor 2 unavailable')
    expect(screen.queryByText('Floor One Room')).not.toBeInTheDocument()
    expect(screen.queryByText('101')).not.toBeInTheDocument()
  })

  it('filters arrivals and departures, switches tabs, and opens a stay detail', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'MANAGER' }
    render(tree('/operations/front-desk'))
    expect(await screen.findByText('BK-101')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Tìm theo mã booking hoặc số phòng'), { target: { value: '101' } })
    fireEvent.change(screen.getByLabelText('Lọc trạng thái check-in'), { target: { value: 'PENDING_CHECKIN' } })
    await waitFor(() => expect(mocks.arrivals).toHaveBeenLastCalledWith({ date: todayISO(), search: '101', status: 'PENDING_CHECKIN' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Khách sắp trả phòng (N06)' }))
    expect(await screen.findByText('BK-201')).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Chỉ hiện quá hạn'))
    await waitFor(() => expect(mocks.departures).toHaveBeenLastCalledWith({ date: todayISO(), search: '101', overdueOnly: true }))
    const detailTrigger = screen.getByRole('button', { name: 'Xem chi tiết' })
    detailTrigger.focus()
    fireEvent.click(detailTrigger)
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('BK-201')
    expect(dialog).toHaveTextContent('Quá hạn')
    expect(dialog).toContainElement(document.activeElement)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(detailTrigger).toHaveFocus()
  })

  it('checks in using a scanned booking QR value', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'RECEPTIONIST' }
    render(tree('/operations/front-desk'))
    await screen.findByText('BK-101')
    fireEvent.change(screen.getByLabelText('Check-in bằng mã booking / QR'), { target: { value: 'CLOUDSTAY:BK-DEMO-101' } })
    fireEvent.submit(screen.getByLabelText('Check-in bằng mã booking / QR').closest('form'))
    await waitFor(() => expect(mocks.checkIn).toHaveBeenCalledWith({ qrCode: 'CLOUDSTAY:BK-DEMO-101' }))
    expect(mocks.showToast).toHaveBeenCalledWith('Đã check-in khách.')
  })

  it('confirms check-out, calls the API, closes the modal and reports the cleaning task', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'MANAGER' }
    render(tree('/operations/front-desk'))
    fireEvent.click(screen.getByRole('tab', { name: 'Khách sắp trả phòng (N06)' }))
    const row = await screen.findByText('BK-201').then((node) => node.closest('tr'))
    fireEvent.click(within(row).getByRole('button', { name: 'Check-out' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('3.200.000')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận check-out' }))
    await waitFor(() => expect(mocks.checkOut).toHaveBeenCalledWith('stay-1', {}))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByText(/Đã check-out BK-201; đã tạo nhiệm vụ dọn phòng clean-task-1/)).toBeInTheDocument()
  })

  it('shows and filters stays, and blocks housekeeping from the stays page', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'RECEPTIONIST' }
    mocks.stays.mockResolvedValue([{ stayId: 'stay-active', status: 'CHECKED_IN', bookingCode: 'CS-101', roomNumber: '101', roomName: 'Garden', floor: 1,
      checkInDate: todayISO(), checkOutDate: addDays(todayISO(), 2), guests: 2, checkedInAt: `${todayISO()}T09:00:00Z`, totalPrice: 2400000 }])
    render(tree('/operations/stays'))
    expect(await screen.findByText('CS-101')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Lọc trạng thái lưu trú'), { target: { value: 'ALL' } })
    await waitFor(() => expect(mocks.stays).toHaveBeenLastCalledWith({ status: 'ALL' }))
    fireEvent.click(screen.getByRole('button', { name: 'Chi tiết' }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('CS-101')
    mocks.auth.user = { ...mocks.auth.user, role: 'HOUSEKEEPING' }
    render(tree('/operations/stays'))
    expect(screen.getByText('Forbidden page')).toBeInTheDocument()
  })

  it('translates operations pages cleanly between VI and EN', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'MANAGER' }
    await changeAppLanguage('en', { persist: false })

    const roomMapView = render(tree('/operations/rooms'))
    expect(await screen.findByRole('heading', { name: 'Room Map' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Operations navigation' })).toBeInTheDocument()
    expect(screen.getAllByText('Arriving today').length).toBeGreaterThan(0)
    roomMapView.unmount()

    const maintenanceView = render(tree('/operations/maintenance'))
    expect(await screen.findByRole('heading', { name: 'Room Maintenance' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Report issue' })).toBeInTheDocument()
    maintenanceView.unmount()

    const analyticsView = render(tree('/operations/analytics'))
    expect(await screen.findByRole('heading', { name: 'Room Usage Analytics' })).toBeInTheDocument()
    expect(screen.getByText('Occupancy rate')).toBeInTheDocument()
    analyticsView.unmount()

    const logsView = render(tree('/operations/logs'))
    expect(await screen.findByRole('heading', { name: 'Operation Logs' })).toBeInTheDocument()
    expect(screen.getByText('No history yet')).toBeInTheDocument()
    logsView.unmount()
  })

  it('uses a localized navigation close label on the mobile drawer in VI and EN', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'MANAGER' }
    const viView = render(tree('/operations'))
    await screen.findByRole('heading', { name: 'Tổng quan lễ tân' })
    fireEvent.click(screen.getByRole('button', { name: 'Mở menu điều hướng' }))
    expect(await screen.findByRole('button', { name: 'Đóng menu điều hướng' })).toBeInTheDocument()
    viView.unmount()

    await changeAppLanguage('en', { persist: false })
    render(tree('/operations'))
    await screen.findByRole('heading', { name: 'Front Desk Overview' })
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }))
    expect(await screen.findByRole('button', { name: 'Close navigation menu' })).toBeInTheDocument()
  })
})
