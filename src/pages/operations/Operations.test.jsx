import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { OperationsRoute } from '../../routes/ProtectedRoute'
import OperationsLayout from '../../layouts/OperationsLayout'
import OperationsDashboardPage from './OperationsDashboardPage'

const mocks = vi.hoisted(() => ({
  auth: { isAuthenticated: true, isOperationsStaff: true, isInitializing: false, restoreError: '', retrySession: vi.fn(), user: { id: 'staff-1', role: 'RECEPTIONIST', fullName: 'Test Staff' }, logout: vi.fn() },
  showToast: vi.fn(), overview: vi.fn(), tasks: vi.fn(), update: vi.fn(),
}))
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => mocks.auth }))
vi.mock('../../contexts/ToastContext', () => ({ useToast: () => ({ showToast: mocks.showToast }) }))
vi.mock('../../api', () => ({ api: { operations: { getReceptionOverview: mocks.overview, getHousekeepingTasks: mocks.tasks, updateHousekeepingTaskStatus: mocks.update } }, getErrorMessage: (error) => error.message }))

function tree(path = '/operations', content = <OperationsDashboardPage />) {
  return <MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/operations" element={<OperationsRoute><OperationsLayout /></OperationsRoute>}>
      <Route index element={content} /><Route path="housekeeping" element={content} />
    </Route>
    <Route path="/login" element={<p>Login page</p>} /><Route path="/forbidden" element={<p>Forbidden page</p>} />
  </Routes></MemoryRouter>
}
const emptyOverview = { date: '2026-12-06', arrivalsToday: [], departuresToday: [], pendingBookings: [], inHouseCount: 0, arrivalCount: 0, departureCount: 0, pendingBookingCount: 0 }

describe('Operations portal', () => {
  beforeEach(() => {
    mocks.auth = { ...mocks.auth, isAuthenticated: true, isOperationsStaff: true, isInitializing: false, restoreError: '', user: { id: 'staff-1', role: 'RECEPTIONIST', fullName: 'Test Staff' } }
    mocks.overview.mockReset().mockResolvedValue(emptyOverview)
    mocks.tasks.mockReset().mockResolvedValue([])
    mocks.update.mockReset().mockResolvedValue({ status: 'IN_PROGRESS' })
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
    ['RECEPTIONIST', ['Tổng quan lễ tân']],
    ['HOUSEKEEPING', ['Nhiệm vụ buồng phòng']],
    ['MANAGER', ['Tổng quan lễ tân', 'Nhiệm vụ buồng phòng']],
    ['ADMIN', ['Tổng quan lễ tân', 'Nhiệm vụ buồng phòng']],
  ])('shows the shared sidebar links for %s', (role, labels) => {
    mocks.auth.user = { ...mocks.auth.user, role }
    render(tree('/operations', <p>Portal content</p>))
    const nav = screen.getByRole('navigation', { name: 'Điều hướng vận hành' })
    expect(within(nav).getAllByRole('link').map((link) => link.textContent.trim())).toEqual(labels)
    expect(screen.getByText(role === 'RECEPTIONIST' ? 'Lễ tân' : role === 'HOUSEKEEPING' ? 'Buồng phòng' : role === 'ADMIN' ? 'Quản trị viên' : 'Quản lý')).toBeInTheDocument()
  })

  it('renders reception loading, empty, and error states', async () => {
    let resolveOverview
    mocks.overview.mockReturnValueOnce(new Promise((resolve) => { resolveOverview = resolve }))
    const view = render(tree())
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải dữ liệu vận hành')
    resolveOverview(emptyOverview)
    expect(await screen.findByText('Tổng quan lễ tân')).toBeInTheDocument()
    expect(screen.getByText('Không có khách đến hôm nay.')).toBeInTheDocument()
    view.unmount()
    mocks.overview.mockRejectedValueOnce(new Error('Could not load'))
    render(tree())
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load')
  })

  it('shows housekeeping empty state and starts an assigned task', async () => {
    mocks.auth.user = { ...mocks.auth.user, role: 'HOUSEKEEPING' }
    mocks.tasks.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 'task-1', status: 'PENDING', roomNumber: '204', roomName: 'Deluxe', taskType: 'CHECKOUT_CLEAN', priority: 'HIGH' }])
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
})
