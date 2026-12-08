import { StrictMode } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../../App'
import { api, resetMockDemo } from '../../../api'
import { ApiError } from '../../../api/errors'
import { clearApiSession } from '../../../api/session'
import { AuthProvider } from '../../../contexts/AuthContext'
import { ToastProvider } from '../../../contexts/ToastContext'

function renderAuthApp(initialEntry) {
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

describe('K03 Forgot Password & Reset Password UI flows', () => {
  beforeEach(() => {
    resetMockDemo()
    clearApiSession()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('navigates from Login -> Forgot Password, validates email, and renders honest 503 blocker when email provider is unconfigured', async () => {
    const user = userEvent.setup({ delay: null })
    renderAuthApp('/login')

    await user.click(await screen.findByRole('link', { name: /Quên mật khẩu\?/i }))
    expect(await screen.findByRole('heading', { name: /Quên mật khẩu/i })).toBeVisible()

    // Client email validation
    await user.click(screen.getByRole('button', { name: /Gửi hướng dẫn đặt lại mật khẩu/i }))
    expect(await screen.findByText(/Vui lòng nhập email hợp lệ\./i)).toBeVisible()

    // Simulate backend 503 EMAIL_SERVICE_NOT_CONFIGURED (never pretends success)
    vi.spyOn(api.identity, 'forgotPassword').mockRejectedValueOnce(
      new ApiError(
        'Dịch vụ gửi email đặt lại mật khẩu chưa được cấu hình trên môi trường này.',
        { status: 503, code: 'EMAIL_SERVICE_NOT_CONFIGURED' },
      ),
    )

    await user.type(screen.getByLabelText(/Email tài khoản/i), 'guest@cloudstay.vn')
    await user.click(screen.getByRole('button', { name: /Gửi hướng dẫn đặt lại mật khẩu/i }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/Dịch vụ email chưa được cấu hình/i)
  }, 15_000)

  it('shows uniform accepted state when email delivery succeeds and completes reset-password flow', async () => {
    const user = userEvent.setup({ delay: null })
    const view1 = renderAuthApp('/forgot-password')

    await user.type(await screen.findByLabelText(/Email tài khoản/i), 'guest@cloudstay.vn')
    await user.click(screen.getByRole('button', { name: /Gửi hướng dẫn đặt lại mật khẩu/i }))
    expect(await screen.findByText(/Yêu cầu đã được tiếp nhận/i)).toBeVisible()
    view1.unmount()

    // Missing token guard
    const viewMissing = renderAuthApp('/reset-password')
    expect(await screen.findByText(/Liên kết không hợp lệ/i)).toBeVisible()
    viewMissing.unmount()

    // Valid token + password reset -> login notice
    vi.spyOn(api.identity, 'resetPassword').mockResolvedValueOnce({
      reset: true,
      reauthenticationRequired: true,
    })
    const view2 = renderAuthApp('/reset-password?token=secure-token-value-at-least-thirty-two-chars')

    await user.type(await screen.findByLabelText(/^Mật khẩu mới/i), 'ResetPass123!')
    await user.type(screen.getByLabelText(/Xác nhận mật khẩu mới/i), 'Mismatch123!')
    await user.click(screen.getByRole('button', { name: /Cập nhật mật khẩu mới/i }))
    expect(await screen.findByText(/Xác nhận mật khẩu chưa khớp/i)).toBeVisible()

    const confirmInput = screen.getByLabelText(/Xác nhận mật khẩu mới/i)
    await user.clear(confirmInput)
    await user.type(confirmInput, 'ResetPass123!')
    await user.click(screen.getByRole('button', { name: /Cập nhật mật khẩu mới/i }))

    expect(await screen.findByText(/^Đặt lại mật khẩu thành công$/i)).toBeVisible()
    await user.click(screen.getByRole('button', { name: /Đi tới trang đăng nhập/i }))

    expect(await screen.findByRole('heading', { name: /Đăng nhập CloudStay/i })).toBeVisible()
    expect(screen.getByText(/Mật khẩu đã được đặt lại thành công\. Vui lòng đăng nhập/i)).toBeVisible()
    view2.unmount()
  }, 20_000)
})
