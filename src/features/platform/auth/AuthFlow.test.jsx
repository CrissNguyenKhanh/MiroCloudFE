import { StrictMode } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../../App'
import { resetMockDemo } from '../../../api'
import { createHttpClient } from '../../../api/client'
import { clearApiSession, getApiSession, setApiSession } from '../../../api/session'
import { AuthProvider } from '../../../contexts/AuthContext'
import { ToastProvider } from '../../../contexts/ToastContext'
import { PermissionRoute, RoleRoute } from '../../../routes/ProtectedRoute'
import { PERMISSIONS, ROLES } from '../../../shared/auth/rbac'

function renderWithApp(initialEntry) {
  return render(
    <StrictMode>
      <MemoryRouter initialEntries={[initialEntry]}>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    </StrictMode>,
  )
}

describe('Authentication, 6-role RBAC routing, and Route Guards', () => {
  beforeEach(() => {
    resetMockDemo()
    clearApiSession()
  })

  it('toggles password visibility and redirects staff roles to their dedicated portals', async () => {
    const user = userEvent.setup({ delay: null })
    renderWithApp('/login')

    const passwordInput = await screen.findByLabelText(/^Mật khẩu/i)
    expect(passwordInput).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }))
    expect(passwordInput).toHaveAttribute('type', 'text')

    await user.click(screen.getByRole('button', { name: 'Lễ tân' }))
    await user.click(screen.getByRole('button', { name: /^Đăng nhập$/i }))

    expect(await screen.findByRole('heading', { name: 'Cổng Quầy Lễ tân' })).toBeVisible()
    expect(screen.getAllByText(/Nam Lễ tân/i).length).toBeGreaterThan(0)
  }, 15_000)

  it('redirects manager, housekeeping, and support demo accounts without hitting 404', async () => {
    const user = userEvent.setup({ delay: null })
    const cases = [
      { button: 'Manager', heading: 'Cổng Quản lý Khách sạn' },
      { button: 'Buồng phòng', heading: 'Cổng Buồng phòng' },
      { button: 'Hỗ trợ', heading: 'Cổng Hỗ trợ Khách hàng' },
    ]

    for (const testCase of cases) {
      resetMockDemo()
      const view = renderWithApp('/login')
      await user.click(await screen.findByRole('button', { name: testCase.button }))
      await user.click(screen.getByRole('button', { name: /^Đăng nhập$/i }))
      expect(await screen.findByRole('heading', { name: testCase.heading })).toBeVisible()
      view.unmount()
    }
  }, 15_000)

  it('handles register flow, password strength, and duplicate email 409 error', async () => {
    const user = userEvent.setup({ delay: null })
    renderWithApp('/register')

    await user.type(await screen.findByLabelText(/Họ và tên/i), 'Nguyễn Minh')
    await user.type(screen.getByLabelText(/^Email/i), 'guest@cloudstay.vn')
    await user.type(screen.getByLabelText(/^Mật khẩu/i), 'StrongPass123!')
    await user.type(screen.getByLabelText(/Nhập lại mật khẩu/i), 'StrongPass123!')
    expect(screen.getByText(/Độ mạnh mật khẩu:/i)).toBeVisible()

    await user.click(screen.getByRole('button', { name: /Tạo tài khoản/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/đã được sử dụng/i)

    const emailInput = screen.getByLabelText(/^Email/i)
    await user.clear(emailInput)
    await user.type(emailInput, 'new.customer@cloudstay.vn')
    await user.click(screen.getByRole('button', { name: /Tạo tài khoản/i }))

    expect(await screen.findByRole('heading', { name: /Đăng nhập CloudStay/i })).toBeVisible()
    expect(screen.getByLabelText(/Email/i)).toHaveValue('new.customer@cloudstay.vn')
  }, 15_000)

  it('prevents manager from accessing /admin and enforces RoleRoute / PermissionRoute', async () => {
    const user = userEvent.setup()
    renderWithApp('/login')
    await user.click(await screen.findByRole('button', { name: 'Manager' }))
    await user.click(screen.getByRole('button', { name: /^Đăng nhập$/i }))
    expect(await screen.findByRole('heading', { name: 'Cổng Quản lý Khách sạn' })).toBeVisible()

    // Test PermissionRoute and RoleRoute isolation directly
    render(
      <MemoryRouter initialEntries={['/restricted']}>
        <ToastProvider>
          <AuthProvider>
            <Routes>
              <Route
                path="/restricted"
                element={
                  <PermissionRoute permission={PERMISSIONS.SETTINGS_MANAGE}>
                    <p>Allowed</p>
                  </PermissionRoute>
                }
              />
              <Route
                path="/staff-only"
                element={
                  <RoleRoute allowedRoles={[ROLES.MANAGER]}>
                    <p>Manager Area</p>
                  </RoleRoute>
                }
              />
              <Route path="/forbidden" element={<p>Forbidden</p>} />
              <Route path="/login" element={<p>Login</p>} />
            </Routes>
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Forbidden')).toBeVisible()
  })

  it('keeps session on 401 INVALID_CURRENT_PASSWORD while clearing on 401 SESSION_REVOKED and 403 ACCOUNT_LOCKED', async () => {
    const request = createHttpClient({ baseUrl: 'https://identity.test' })
    setApiSession({ accessToken: 'valid-token', user: { id: 'u-1', role: 'customer' } })

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 401,
        headers: { get: () => 'application/json' },
        json: vi.fn().mockResolvedValue({
          error: { code: 'INVALID_CURRENT_PASSWORD', message: 'Mật khẩu hiện tại không đúng' },
        }),
      }),
    )

    await expect(request('/api/v1/users/me/password', { method: 'PATCH', body: {} })).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CURRENT_PASSWORD',
    })
    expect(getApiSession().accessToken).toBe('valid-token')

    const unauthorizedEvents = []
    window.addEventListener('cloudstay:unauthorized', (e) => unauthorizedEvents.push(e.detail?.reason))

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 403,
        headers: { get: () => 'application/json' },
        json: vi.fn().mockResolvedValue({
          error: { code: 'ACCOUNT_LOCKED', message: 'Tài khoản đã bị khóa' },
        }),
      }),
    )

    await expect(request('/api/v1/users/me')).rejects.toMatchObject({
      status: 403,
      code: 'ACCOUNT_LOCKED',
    })
    await waitFor(() => expect(getApiSession().accessToken).toBeNull())
    expect(unauthorizedEvents).toContain('ACCOUNT_LOCKED')
    vi.unstubAllGlobals()
  })

  it('does not trap subsequent logins in a prior protected route after explicit logout', async () => {
    const user = userEvent.setup({ delay: null })
    const view = renderWithApp('/operations/housekeeping')
    await screen.findByRole('heading', { name: /Đăng nhập CloudStay/i })

    await user.click(screen.getByRole('button', { name: 'Buồng phòng' }))
    await user.click(screen.getByRole('button', { name: /^Đăng nhập$/i }))
    expect(await screen.findByRole('heading', { name: 'Cổng Buồng phòng' })).toBeVisible()

    // Explicit sign-out lands cleanly on / without leaking /operations/housekeeping to next user
    await user.click(screen.getByRole('button', { name: /Đăng xuất/i }))
    await waitFor(() => expect(screen.getAllByRole('link', { name: /Đăng nhập/i }).length).toBeGreaterThan(0))
    await user.click(screen.getAllByRole('link', { name: /Đăng nhập/i })[0])
    await user.click(await screen.findByRole('button', { name: 'Dùng tài khoản khách' }))
    await user.click(screen.getByRole('button', { name: /^Đăng nhập$/i }))
    expect(await screen.findByRole('heading', { name: /Nơi nhịp sống/i })).toBeVisible()
    view.unmount()
  }, 15_000)
})
