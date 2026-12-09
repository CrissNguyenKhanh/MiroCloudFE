import { render, screen, within, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BookingDetailPage from './BookingDetailPage'

const mocks = vi.hoisted(() => ({ getById: vi.fn(), getForBooking: vi.fn(), create: vi.fn(), cancelMine: vi.fn(), reschedule: vi.fn(), unavailableDates: vi.fn(), showToast: vi.fn() }))
vi.mock('../api', () => ({ api: { bookings: { getById: mocks.getById, cancelMine: mocks.cancelMine, reschedule: mocks.reschedule }, rooms: { unavailableDates: mocks.unavailableDates }, payments: { getForBooking: mocks.getForBooking, create: mocks.create } } }))
vi.mock('../contexts/ToastContext', () => ({ useToast: () => ({ showToast: mocks.showToast }) }))

const booking = { id: 'book-1', code: 'BK-001', checkInDate: '2028-06-10', checkOutDate: '2028-06-12', nights: 2, guests: 2, room: { id: 'room-1', name: 'Deluxe', roomNumber: '101' }, nightlyRate: 1_000_000, totalPrice: 2_000_000, status: 'confirmed', paymentStatus: 'unpaid', canCancel: true, canReschedule: true }
function renderPage() { return render(<MemoryRouter initialEntries={['/bookings/book-1']}><Routes><Route path="/bookings/:bookingId" element={<BookingDetailPage />} /><Route path="/bookings" element={<h1>Đơn đặt phòng</h1>} /></Routes></MemoryRouter>) }

describe('BookingDetailPage', () => {
  beforeEach(() => { mocks.getById.mockReset().mockResolvedValue(booking); mocks.getForBooking.mockReset().mockResolvedValue(null); mocks.create.mockReset(); mocks.cancelMine.mockReset(); mocks.reschedule.mockReset(); mocks.unavailableDates.mockReset().mockResolvedValue({ unavailableDates: [] }); mocks.showToast.mockReset() })

  it('shows booking information, statuses, copies its code and links to list', async () => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockResolvedValue(undefined) } })
    renderPage()
    expect(await screen.findByText('BK-001')).toBeVisible()
    expect(document.querySelector('main')).toBeNull()
    expect(screen.getByText('Đã xác nhận')).toBeVisible()
    expect(screen.getAllByText('Chưa thanh toán').length).toBeGreaterThan(1)
    await userEvent.click(screen.getByRole('button', { name: 'Sao chép mã đặt phòng' }))
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('BK-001')
    await userEvent.click(screen.getByRole('link', { name: '← Đơn đặt phòng' }))
    expect(await screen.findByRole('heading', { name: 'Đơn đặt phòng' })).toBeVisible()
  })

  it('shows payment receipt fields when the payment API returns a succeeded payment', async () => {
    mocks.getForBooking.mockResolvedValue({ id: 'pay-1', amount: 2_000_000, provider: 'MOCK', method: 'MOCK', status: 'succeeded', paidAt: '2028-06-01T08:00:00.000Z', providerTransactionId: 'TX-1' })
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Biên nhận thanh toán' })).toBeVisible()
    expect(screen.getByText('TX-1')).toBeVisible()
    expect(screen.getAllByText('Đã thanh toán').length).toBeGreaterThan(1)
    expect(screen.getByText(/Thông tin hóa đơn sẽ hiển thị/)).toBeVisible()
  })

  it.each([
    ['pending', 'Đang xử lý'],
    ['failed', 'Thanh toán thất bại'],
  ])('shows the %s payment state from the payment API', async (status, label) => {
    mocks.getForBooking.mockResolvedValue({ id: 'pay-2', amount: 2_000_000, provider: 'MOCK', status })
    renderPage()
    expect(await screen.findAllByText(label)).not.toHaveLength(0)
  })

  it('renders an invoice link only when the backend provides one', async () => {
    mocks.getById.mockResolvedValue({ ...booking, invoiceUrl: 'https://example.test/invoice/BK-001' })
    renderPage()
    const invoice = await screen.findByRole('link', { name: 'Xem hóa đơn' })
    expect(invoice).toHaveAttribute('href', 'https://example.test/invoice/BK-001')
    expect(invoice).toHaveAttribute('target', '_blank')
  })

  it('shows a private not-found state for BOOKING_NOT_FOUND and retries other errors', async () => {
    mocks.getById.mockRejectedValueOnce(Object.assign(new Error('missing'), { status: 404, code: 'BOOKING_NOT_FOUND' }))
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Không tìm thấy đơn đặt phòng' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Về đơn đặt phòng' })).toHaveAttribute('href', '/bookings')
  })

  it('shows a retry action for non-404 errors', async () => {
    mocks.getById.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(booking)
    renderPage()
    expect(await screen.findByRole('alert')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: /thử lại/i }))
    await waitFor(() => expect(mocks.getById).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('BK-001')).toBeVisible()
  })

  it('excludes the current booking dates but still blocks unrelated unavailable dates', async () => {
    mocks.unavailableDates.mockResolvedValue({ unavailableDates: ['2028-06-10', '2028-06-11', '2028-06-15'] })
    mocks.reschedule.mockResolvedValue({ ...booking, checkInDate: '2028-06-11', checkOutDate: '2028-06-13' })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Đổi lịch', exact: true }))
    await waitFor(() => expect(mocks.unavailableDates).toHaveBeenCalled())
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Ngày nhận phòng'), { target: { value: '2028-06-11' } })
    fireEvent.change(within(dialog).getByLabelText('Ngày trả phòng'), { target: { value: '2028-06-16' } })
    expect(within(dialog).getByRole('button', { name: 'Xác nhận', exact: true })).toBeDisabled()
    fireEvent.change(within(dialog).getByLabelText('Ngày trả phòng'), { target: { value: '2028-06-13' } })
    expect(within(dialog).getByRole('button', { name: 'Xác nhận', exact: true })).toBeEnabled()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận', exact: true }))
    await waitFor(() => expect(mocks.reschedule).toHaveBeenCalledWith('book-1', { checkIn: '2028-06-11', checkOut: '2028-06-13' }))
  })

  it('reschedules the existing booking and updates its displayed date range', async () => {
    mocks.reschedule.mockResolvedValue({ ...booking, checkInDate: '2028-06-11', checkOutDate: '2028-06-13' })
    renderPage()
    await screen.findByText('BK-001')
    await userEvent.click(screen.getByRole('button', { name: 'Đổi lịch' }))
    const checkIn = await screen.findByLabelText('Ngày nhận phòng')
    await userEvent.clear(checkIn)
    await userEvent.type(checkIn, '2028-06-11')
    const checkOut = screen.getByLabelText('Ngày trả phòng')
    await userEvent.clear(checkOut)
    await userEvent.type(checkOut, '2028-06-13')
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }))
    await waitFor(() => expect(mocks.reschedule).toHaveBeenCalledWith('book-1', { checkIn: '2028-06-11', checkOut: '2028-06-13' }))
    expect(mocks.create).not.toHaveBeenCalled()
    expect(await screen.findByText(/11\/06\/2028.*13\/06\/2028/)).toBeVisible()
  })

  it('confirms cancellation with an optional reason and updates the booking state', async () => {
    mocks.cancelMine.mockResolvedValue({ ...booking, status: 'cancelled' })
    renderPage()
    await screen.findByText('BK-001')
    await userEvent.click(screen.getByRole('button', { name: 'Hủy đặt phòng' }))
    await userEvent.type(screen.getByLabelText('Lý do hủy (không bắt buộc)'), 'Thay đổi kế hoạch')
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }))
    await waitFor(() => expect(mocks.cancelMine).toHaveBeenCalledWith('book-1', { reason: 'Thay đổi kế hoạch' }))
    expect(await screen.findByText('Đã hủy')).toBeVisible()
  })

  it.each([
    ['CANCELLATION_WINDOW_PASSED', 'Đã qua hạn hủy'],
    ['PAID_BOOKING_CANNOT_CANCEL', 'Đơn đã thanh toán'],
    ['STAY_ALREADY_ACTIVE', 'kỳ lưu trú'],
  ])('shows the cancellation guidance for %s', async (code, message) => {
    mocks.cancelMine.mockRejectedValue(Object.assign(new Error('conflict'), { code }))
    renderPage()
    await screen.findByText('BK-001')
    await userEvent.click(screen.getByRole('button', { name: 'Hủy đặt phòng' }))
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })

  it('blocks changing paid bookings to a different number of nights and blocks the original date range', async () => {
    mocks.getById.mockResolvedValue({ ...booking, paymentStatus: 'succeeded', canCancel: false })
    mocks.getForBooking.mockResolvedValue({ status: 'succeeded' })
    renderPage()
    await screen.findByText('BK-001')
    await userEvent.click(screen.getByRole('button', { name: 'Đổi lịch' }))
    expect(screen.getByRole('button', { name: 'Xác nhận' })).toBeDisabled()
    expect(screen.getByText('Chọn khoảng ngày mới để tiếp tục.')).toBeVisible()
    const checkOut = screen.getByLabelText('Ngày trả phòng')
    await userEvent.clear(checkOut)
    await userEvent.type(checkOut, '2028-06-13')
    expect(screen.getByRole('button', { name: 'Xác nhận' })).toBeDisabled()
    expect(screen.getByText(/Số đêm thay đổi cần điều chỉnh thanh toán/)).toBeVisible()
    expect(mocks.reschedule).not.toHaveBeenCalled()
  })

  it('does not submit a reschedule twice while the first request is pending', async () => {
    mocks.reschedule.mockReturnValue(new Promise(() => {}))
    renderPage()
    await screen.findByText('BK-001')
    await userEvent.click(screen.getByRole('button', { name: 'Đổi lịch' }))
    await userEvent.clear(screen.getByLabelText('Ngày nhận phòng'))
    await userEvent.type(screen.getByLabelText('Ngày nhận phòng'), '2028-06-11')
    await userEvent.clear(screen.getByLabelText('Ngày trả phòng'))
    await userEvent.type(screen.getByLabelText('Ngày trả phòng'), '2028-06-13')
    const submit = screen.getByRole('button', { name: 'Xác nhận' })
    await userEvent.click(submit)
    await userEvent.click(submit)
    expect(mocks.reschedule).toHaveBeenCalledTimes(1)
  })
})
