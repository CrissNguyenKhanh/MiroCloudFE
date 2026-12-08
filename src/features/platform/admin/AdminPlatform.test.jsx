import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, resetMockDemo } from '../../../api'
import { AuthProvider } from '../../../contexts/AuthContext'
import { PublicSettingsProvider } from '../../../contexts/PublicSettingsContext'
import { ToastProvider } from '../../../contexts/ToastContext'
import AdminAuditLogsPage from '../../../pages/admin/AdminAuditLogsPage'
import AdminDashboardPage from '../../../pages/admin/AdminDashboardPage'
import AdminRolesPage from '../../../pages/admin/AdminRolesPage'
import AdminSettingsPage from '../../../pages/admin/AdminSettingsPage'
import AdminStaffPage from '../../../pages/admin/AdminStaffPage'
import AdminUsersPage from '../../../pages/admin/AdminUsersPage'

function wrap(ui) {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <PublicSettingsProvider>
          <AuthProvider>{ui}</AuthProvider>
        </PublicSettingsProvider>
      </ToastProvider>
    </MemoryRouter>,
  )
}

describe('Super Admin Platform & Administration pages', () => {
  beforeEach(async () => {
    resetMockDemo()
    await api.identity.login({ email: 'admin@cloudstay.vn', password: 'Admin123!' })
  })

  it('renders Super Admin Dashboard metrics and shows unavailable when notification unread_count is null', async () => {
    const spy = vi.spyOn(api.identity, 'getDashboard').mockResolvedValueOnce({
      summary: {
        totalUsers: 12,
        totalCustomers: 7,
        totalStaff: 4,
        totalAdmins: 1,
        activeUsers: 11,
        lockedUsers: 1,
      },
      roleBreakdown: {
        customer: 7,
        receptionist: 1,
        housekeeping: 1,
        support: 1,
        manager: 1,
        admin: 1,
      },
      registrationsByDay: [{ date: '2026-12-05', count: 3 }],
      recentUsers: [],
      recentAuditLogs: [],
      notifications: { unreadCount: null, available: false },
    })

    wrap(<AdminDashboardPage />)

    expect(await screen.findByText('12')).toBeVisible()
    expect(screen.getByText('Chưa khả dụng')).toBeVisible()
    expect(screen.getByText(/1 tài khoản đang bị khóa/i)).toBeVisible()
    spy.mockRestore()
  })

  it('filters users, opens detail drawer, confirms lock/unlock, and handles last-admin 409 protection', async () => {
    const user = userEvent.setup()
    wrap(<AdminUsersPage />)

    expect(await screen.findByText('Nguyễn An')).toBeVisible()

    await user.selectOptions(screen.getByLabelText('Lọc theo vai trò'), 'customer')
    await waitFor(() => {
      expect(screen.queryByText('Hiền Quản lý')).not.toBeInTheDocument()
    })
    expect(screen.getByText('Nguyễn An')).toBeVisible()

    await user.click(screen.getByRole('button', { name: /Chi tiết/i }))
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getAllByText('guest@cloudstay.vn').length).toBeGreaterThan(0)
    await user.click(within(drawer).getByRole('button', { name: 'Đóng ngăn chi tiết' }))

    await user.click(screen.getByRole('button', { name: /^Khóa$/i }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/guest@cloudstay.vn/i)).toBeVisible()
    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận khóa' }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Mở khóa/i })).toBeVisible()
    })

    // Verify 409 LAST_ADMIN_PROTECTED surface on role change
    await user.selectOptions(screen.getByLabelText('Lọc theo vai trò'), 'admin')
    await screen.findByText('Khánh Quản trị')
    await user.click(screen.getByRole('button', { name: /Đổi quyền/i }))
    await user.selectOptions(screen.getByLabelText(/Chọn vai trò mới/i), 'manager')
    await user.click(screen.getByRole('button', { name: /Tiếp tục xác nhận/i }))
    await user.click(screen.getByRole('button', { name: /Xác nhận đổi quyền/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/tự thay đổi vai trò|quản trị/i)
  }, 12_000)

  it('creates and updates hotel staff accounts without exposing ADMIN role in Staff creation', async () => {
    const user = userEvent.setup()
    wrap(<AdminStaffPage />)

    expect(await screen.findByText('Hiền Quản lý')).toBeVisible()
    await user.click(screen.getByRole('button', { name: /Tạo nhân viên/i }))

    const modal = await screen.findByRole('dialog')
    const roleSelect = within(modal).getByLabelText(/Vai trò nhân viên/i)
    expect(within(roleSelect).queryByText(/ADMIN/)).not.toBeInTheDocument()

    await user.type(within(modal).getByLabelText(/Họ và tên/i), 'Võ Lễ Tân Mới')
    await user.type(within(modal).getByLabelText(/Email công việc/i), 'new.staff@cloudstay.vn')
    await user.type(within(modal).getByLabelText(/Mật khẩu ban đầu/i), 'StaffPass123!')
    await user.click(within(modal).getByRole('button', { name: /^Tạo nhân viên$/i }))

    expect(await screen.findByText('Võ Lễ Tân Mới')).toBeVisible()
  }, 10_000)

  it('renders read-only Roles & Permissions matrix without fake edit controls', async () => {
    wrap(<AdminRolesPage />)

    expect(await screen.findByRole('heading', { name: /Vai trò & Ma trận phân quyền/i })).toBeVisible()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Lưu/i })).not.toBeInTheDocument()
    expect(screen.getByText(/Notification Audience:/i)).toBeVisible()
  })

  it('filters audit logs, validates actor UUID, and opens detail drawer', async () => {
    const user = userEvent.setup()
    wrap(<AdminAuditLogsPage />)

    expect(await screen.findByText('STAFF_CREATED')).toBeVisible()
    await user.type(screen.getByLabelText('Lọc theo Actor UUID'), 'not-a-uuid')
    await user.click(screen.getByRole('button', { name: 'Áp dụng' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/UUID/i)

    await user.click(screen.getByRole('button', { name: /Xóa lọc/i }))
    await user.click(screen.getAllByRole('button', { name: /Metadata/i })[0])
    expect(await screen.findByRole('dialog')).toHaveTextContent(/Safe Metadata/i)
  })

  it('loads and updates allow-listed System Settings with validation', async () => {
    const user = userEvent.setup()
    wrap(<AdminSettingsPage />)

    const hotelInput = await screen.findByLabelText(/Tên khách sạn/i)
    expect(hotelInput).toHaveValue('CloudStay Hotel')

    await user.clear(hotelInput)
    await user.type(hotelInput, 'CloudStay Luxury Saigon')
    expect(screen.getByText(/Bạn có thay đổi cài đặt chưa được lưu/i)).toBeVisible()

    await user.click(screen.getByRole('button', { name: /Lưu cài đặt/i }))
    await waitFor(async () => {
      const publicSettings = await api.identity.getPublicSettings()
      expect(publicSettings.hotelName).toBe('CloudStay Luxury Saigon')
    })
  })
})
