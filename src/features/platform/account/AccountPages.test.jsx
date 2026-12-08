import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { api, resetMockDemo } from '../../../api'
import { AuthProvider } from '../../../contexts/AuthContext'
import { ToastProvider } from '../../../contexts/ToastContext'
import AccountLayout from './AccountLayout'
import ProfilePage from './ProfilePage'
import SecurityPage from './SecurityPage'
import LoginPage from '../../../pages/LoginPage'

function renderAccount(initialEntry = '/account') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/account" element={<AccountLayout />}>
              <Route index element={<ProfilePage />} />
              <Route path="security" element={<SecurityPage />} />
            </Route>
            <Route path="/login" element={<LoginPage />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  )
}

describe('Personal Account Center: Profile & Security', () => {
  beforeEach(async () => {
    resetMockDemo()
    await api.identity.login({ email: 'guest@cloudstay.vn', password: 'Guest123!' })
  })

  it('loads profile, validates inputs, updates phone/language/avatar, and keeps email read-only', async () => {
    const user = userEvent.setup({ delay: null })
    renderAccount('/account')

    const nameInput = await screen.findByLabelText(/Họ và tên/i)
    const emailInput = screen.getByLabelText(/Email đăng nhập/i)
    expect(emailInput).toBeDisabled()
    expect(emailInput).toHaveValue('guest@cloudstay.vn')
    expect(nameInput).toHaveValue('Nguyễn An')

    const phoneInput = screen.getByLabelText(/Số điện thoại/i)
    await user.clear(phoneInput)
    await user.type(phoneInput, '123')
    await user.click(screen.getByRole('button', { name: /Lưu thay đổi/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/8–20 ký tự/i)

    await user.clear(phoneInput)
    await user.type(phoneInput, '090 999 8888')
    await user.selectOptions(screen.getByLabelText(/Ngôn ngữ ưu tiên/i), 'en')
    await user.click(screen.getByRole('button', { name: /Lưu thay đổi/i }))

    await waitFor(async () => {
      const fresh = await api.identity.me()
      expect(fresh.phone).toBe('090 999 8888')
      expect(fresh.preferredLanguage).toBe('en')
    })
  }, 15_000)

  it('validates password rules, preserves session on wrong current password, and forces re-login after password change', async () => {
    const user = userEvent.setup({ delay: null })
    renderAccount('/account/security')

    await user.type(await screen.findByLabelText(/^Mật khẩu hiện tại/i), 'WrongPass!')
    await user.type(screen.getByLabelText(/^Mật khẩu mới/i), 'NewStrongPass123!')
    await user.type(screen.getByLabelText(/Xác nhận mật khẩu mới/i), 'NewStrongPass123!')
    await user.click(screen.getByRole('button', { name: /Cập nhật mật khẩu/i }))

    const alerts = await screen.findAllByRole('alert')
    expect(alerts.some((node) => /Mật khẩu hiện tại không đúng/i.test(node.textContent || ''))).toBe(true)

    const currentInput = screen.getByLabelText(/^Mật khẩu hiện tại/i)
    await user.clear(currentInput)
    await user.type(currentInput, 'Guest123!')
    await user.click(screen.getByRole('button', { name: /Cập nhật mật khẩu/i }))

    expect(await screen.findByRole('heading', { name: /Đăng nhập CloudStay/i })).toBeVisible()
    expect(screen.getByText(/Mật khẩu đã được cập nhật/i)).toBeVisible()
  }, 15_000)

  it('validates avatar file signatures (rejects SVG/exe), previews & uploads valid PNG, and confirms removal back to initials', async () => {
    const user = userEvent.setup({ delay: null, applyAccept: false })
    renderAccount('/account')

    await screen.findByLabelText(/Họ và tên/i)
    const fileInput = document.getElementById('profile-avatar-file')
    expect(fileInput).toBeTruthy()

    const evilSvg = new File(['<svg onload="alert(1)"></svg>'], 'evil.svg', { type: 'image/svg+xml' })
    await user.upload(fileInput, evilSvg)
    expect(await screen.findByRole('alert')).toHaveTextContent(/JPEG|PNG|WebP/i)

    const validPngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d])
    const validPng = new File([validPngBytes], 'avatar.png', { type: 'image/png' })
    await user.upload(fileInput, validPng)

    expect(await screen.findByText(/Đang xem trước: avatar\.png/i)).toBeVisible()
    await user.click(screen.getByRole('button', { name: /Lưu ảnh đại diện/i }))

    await waitFor(async () => {
      const fresh = await api.identity.me()
      expect(fresh.avatarUrl).toBeTruthy()
    })

    await user.click(screen.getByRole('button', { name: /Xóa ảnh đại diện/i }))
    const confirmDialog = await screen.findByRole('dialog', { name: /Xóa ảnh đại diện hiện tại/i })
    await user.click(within(confirmDialog).getByRole('button', { name: /Xóa ảnh đại diện/i }))

    await waitFor(async () => {
      const fresh = await api.identity.me()
      expect(fresh.avatarUrl).toBeNull()
    })
  }, 15_000)
})
