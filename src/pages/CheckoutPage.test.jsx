import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CheckoutPage from './CheckoutPage'

const mocks = vi.hoisted(() => ({ getById: vi.fn(), create: vi.fn() }))
vi.mock('../api', () => ({ api: { rooms: { getById: mocks.getById }, bookings: { create: mocks.create } }, isMockMode: false }))
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { fullName: 'Nguyen An', email: 'an@example.com' } }) }))

function LocationText() { const location = useLocation(); return <output aria-label="URL">{location.search}</output> }
function renderCheckout(search = '?checkIn=2028-06-10&checkOut=2028-06-12&guests=2') {
  return render(<MemoryRouter initialEntries={[`/checkout/room-1${search}`]}><Routes><Route path="/checkout/:roomId" element={<><CheckoutPage /><LocationText /></>} /><Route path="/booking/success/:bookingId" element={<h1>Đặt thành công</h1>} /></Routes></MemoryRouter>)
}
const room = { id: 'room-1', name: 'Deluxe', roomNumber: '101', capacity: 3, pricePerNight: 1_000_000, stay: { available: true, totalPrice: 2_000_000 } }

describe('CheckoutPage wizard', () => {
  beforeEach(() => { mocks.getById.mockReset(); mocks.getById.mockResolvedValue(room); mocks.create.mockReset() })

  it('validates guests, reloads availability when dates change, and keeps query state', async () => {
    const user = userEvent.setup()
    renderCheckout()
    await screen.findByRole('heading', { name: 'Ngày và khách' })
    expect(screen.getByRole('list', { name: 'Các bước đặt phòng' }).querySelector('[aria-current="step"]')).toHaveTextContent('Ngày và khách')
    fireEvent.change(screen.getByLabelText('Ngày nhận phòng'), { target: { value: '2028-06-11' } })
    await waitFor(() => expect(mocks.getById).toHaveBeenLastCalledWith('room-1', { checkIn: '2028-06-11', checkOut: '2028-06-12' }))
    fireEvent.change(screen.getByLabelText('Số khách'), { target: { value: '4' } })
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }))
    expect(screen.getByText('Phòng này phù hợp tối đa 3 khách.')).toBeVisible()
    fireEvent.change(screen.getByLabelText('Số khách'), { target: { value: '2' } })
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }))
    expect(await screen.findByRole('heading', { name: 'Thông tin khách' })).toBeVisible()
    expect(screen.getByLabelText('URL')).toHaveTextContent('step=2')
  })

  it('blocks unavailable rooms and does not create without policy acceptance', async () => {
    mocks.getById.mockResolvedValue({ ...room, stay: { available: false } })
    const user = userEvent.setup()
    renderCheckout()
    expect(await screen.findByRole('alert')).toHaveTextContent('Phòng không còn trống')
    expect(screen.getByRole('link', { name: 'Tìm phòng khác' })).toBeVisible()
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('keeps stay fields mounted while checking availability after a date change', async () => {
    let resolveRefresh
    mocks.getById.mockReset().mockResolvedValueOnce(room).mockReturnValueOnce(new Promise((resolve) => { resolveRefresh = resolve }))
    renderCheckout()
    const checkIn = await screen.findByLabelText('Ngày nhận phòng')
    fireEvent.change(checkIn, { target: { value: '2028-06-11' } })
    expect(screen.getByLabelText('Ngày nhận phòng')).toBe(checkIn)
    expect(screen.getByText('Đang kiểm tra phòng trống…')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeDisabled()
    resolveRefresh(room)
  })

  it('sends invalid direct step links back to stay details and requires policy again after changes', async () => {
    const user = userEvent.setup()
    renderCheckout('?checkIn=2028-06-12&checkOut=2028-06-11&guests=2&step=3')
    await screen.findByLabelText('Ngày nhận phòng')
    await waitFor(() => expect(screen.getByRole('list', { name: 'Các bước đặt phòng' }).querySelector('[aria-current="step"]')).toHaveTextContent('Ngày và khách'))

    fireEvent.change(screen.getByLabelText('Ngày nhận phòng'), { target: { value: '2028-06-10' } })
    fireEvent.change(screen.getByLabelText('Ngày trả phòng'), { target: { value: '2028-06-12' } })
    await waitFor(() => expect(mocks.getById).toHaveBeenLastCalledWith('room-1', { checkIn: '2028-06-10', checkOut: '2028-06-12' }))
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }))
    await screen.findByRole('heading', { name: 'Thông tin khách' })
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Quay lại' }))
    fireEvent.change(screen.getByLabelText('Ngày trả phòng'), { target: { value: '2028-06-13' } })
    await waitFor(() => expect(mocks.getById).toHaveBeenLastCalledWith('room-1', { checkIn: '2028-06-10', checkOut: '2028-06-13' }))
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }))
    expect(await screen.findByRole('heading', { name: 'Thông tin khách' })).toBeVisible()
    expect(screen.getByRole('checkbox')).not.toBeChecked()
  })

  it('returns unavailable direct submits to step one without creating a booking', async () => {
    mocks.getById.mockResolvedValue({ ...room, stay: { available: false } })
    renderCheckout('?checkIn=2028-06-10&checkOut=2028-06-12&guests=2&step=3')
    await screen.findByLabelText('Ngày nhận phòng')
    await waitFor(() => expect(screen.getByRole('list', { name: 'Các bước đặt phòng' }).querySelector('[aria-current="step"]')).toHaveTextContent('Ngày và khách'))
    expect(screen.getByRole('alert')).toHaveTextContent('Phòng không còn trống')
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('returns a direct step-three visit without policy acceptance to step two', async () => {
    renderCheckout('?checkIn=2028-06-10&checkOut=2028-06-12&guests=2&step=3')
    await screen.findByRole('heading', { name: 'Thông tin khách' })
    expect(screen.getByRole('list', { name: 'Các bước đặt phòng' }).querySelector('[aria-current="step"]')).toHaveTextContent('Xác nhận giá')
    expect(screen.getByText(/Vui lòng xác nhận thông tin/)).toBeVisible()
  })

  it('formats the final stay dates and shows only the sidebar price summary', async () => {
    renderCheckout('?checkIn=2028-06-10&checkOut=2028-06-12&guests=2&step=3')
    await screen.findByRole('heading', { name: 'Xác nhận đặt phòng' })
    const confirmation = screen.getByRole('heading', { name: 'Xác nhận đặt phòng' }).closest('section')
    expect(confirmation).toHaveTextContent(/10\/06\/2028 — 12\/06\/2028/)
    expect(confirmation).not.toHaveTextContent('2028-06-10')
    expect(document.querySelectorAll('.price-summary')).toHaveLength(1)
  })

  it('requires policy confirmation and submits once with a stable idempotency key', async () => {
    mocks.create.mockResolvedValue({ id: 'booking-1' })
    const user = userEvent.setup()
    renderCheckout('?checkIn=2028-06-10&checkOut=2028-06-12&guests=2&step=2')
    await screen.findByRole('heading', { name: 'Thông tin khách' })
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }))
    expect(screen.getByText('Bạn cần xác nhận thông tin và chính sách hủy.')).toBeVisible()
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }))
    await screen.findByRole('heading', { name: 'Xác nhận đặt phòng' })
    const submit = screen.getByRole('button', { name: 'Xác nhận đặt phòng' })
    await user.dblClick(submit)
    await screen.findByRole('heading', { name: 'Đặt thành công' })
    expect(mocks.create).toHaveBeenCalledTimes(1)
    expect(mocks.create.mock.calls[0][1].idempotencyKey).toBeTruthy()
  })
})
