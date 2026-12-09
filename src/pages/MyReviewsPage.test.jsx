import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import MyReviewsPage from './MyReviewsPage'

const mocks = vi.hoisted(() => ({ mine: vi.fn(), update: vi.fn(), remove: vi.fn(), showToast: vi.fn() }))
vi.mock('../api', () => ({ api: { reviews: { mine: mocks.mine, update: mocks.update, remove: mocks.remove } } }))
vi.mock('../contexts/ToastContext', () => ({ useToast: () => ({ showToast: mocks.showToast }) }))

const review = { id: 'review-1', bookingId: 'booking-1', roomId: 'room-1', roomName: 'Deluxe', rating: 4, title: 'Kỳ nghỉ dễ chịu', comment: 'Phòng sạch', reviewerName: 'An', status: 'hidden', createdAt: '2028-01-01T10:00:00Z', updatedAt: '2028-01-01T10:00:00Z' }
function renderPage() { return render(<MemoryRouter initialEntries={['/reviews']}><Routes><Route path="/reviews" element={<MyReviewsPage />} /><Route path="/bookings" element={<h1>Đơn của tôi</h1>} /></Routes></MemoryRouter>) }

describe('MyReviewsPage', () => {
  beforeEach(() => { mocks.mine.mockReset(); mocks.update.mockReset(); mocks.remove.mockReset(); mocks.showToast.mockReset() })

  it('shows loading then the empty state and its working link', async () => {
    let resolveRequest
    mocks.mine.mockReturnValueOnce(new Promise((resolve) => { resolveRequest = resolve }))
    renderPage()
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải đánh giá')
    resolveRequest({ data: [], meta: { total: 0 } })
    expect(await screen.findByText('Bạn chưa có đánh giá nào')).toBeVisible()
    await userEvent.click(screen.getByRole('link', { name: /Xem đơn của tôi/ }))
    expect(await screen.findByRole('heading', { name: 'Đơn của tôi' })).toBeVisible()
  })

  it('shows an API error with retry', async () => {
    mocks.mine.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: [], meta: { total: 0 } })
    renderPage()
    expect(await screen.findByRole('alert')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: /thử lại/i }))
    expect(await screen.findByText('Bạn chưa có đánh giá nào')).toBeVisible()
    expect(mocks.mine).toHaveBeenCalledTimes(2)
  })

  it('shows the owner hidden status, edits and confirms before deleting', async () => {
    mocks.mine.mockResolvedValue({ data: [review], meta: { total: 1 } })
    mocks.update.mockResolvedValue(review)
    mocks.remove.mockResolvedValue(undefined)
    renderPage()
    expect(await screen.findByText(/đã ẩn đánh giá này khỏi trang phòng/i)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Sửa đánh giá' })).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Sửa đánh giá' }))
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith('review-1', { rating: 4, title: 'Kỳ nghỉ dễ chịu', comment: 'Phòng sạch', displayName: 'An' }))
    await userEvent.click(screen.getByRole('button', { name: 'Xóa' }))
    expect(screen.getByText('Xóa đánh giá này?')).toBeVisible()
    expect(mocks.remove).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Giữ lại' }))
    expect(mocks.remove).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Xóa' }))
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận xóa' }))
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith('review-1'))
  })
})
