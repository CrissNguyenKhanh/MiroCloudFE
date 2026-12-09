import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api, resetMockDemo } from '../../api'
import RoomReviews from './RoomReviews'

describe('RoomReviews (mock API)', () => {
  beforeEach(async () => {
    await resetMockDemo()
  })

  afterEach(() => vi.restoreAllMocks())

  it('shows the summary, lists visible reviews and filters by star count', async () => {
    render(<RoomReviews roomId="room-deluxe-skyline" />)

    expect(await screen.findByText('Cửa sổ nhìn ra thành phố tuyệt đẹp')).toBeVisible()
    expect(screen.getByText('3 đánh giá')).toBeVisible()
    expect(screen.getByText('4.7')).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: '4 sao: 1 đánh giá' }))

    expect(await screen.findByText(/Đang lọc 4 sao/)).toBeVisible()
    const list = document.querySelector('.review-list')
    expect(within(list).getAllByRole('article')).toHaveLength(1)
    expect(within(list).getByText('Thu Hà')).toBeVisible()
    expect(screen.queryByText('Minh Anh')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Xem tất cả' }))
    expect(await screen.findByText('Minh Anh')).toBeVisible()
  })

  it('explains an empty room without inventing a rating', async () => {
    render(<RoomReviews roomId="room-twin-comfort" />)

    expect(await screen.findByText(/chưa có đánh giá/i)).toBeVisible()
    expect(screen.queryByText('0.0')).not.toBeInTheDocument()
  })

  it('shows loading and retries after a room-review API error', async () => {
    let resolveInitial
    const summary = { averageRating: 5, reviewCount: 1, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 1 } }
    const page = { data: [{ id: 'review-1', roomId: 'room-test', rating: 5, reviewerName: 'Minh', comment: 'Phòng tốt', createdAt: '2028-01-01T00:00:00Z' }], meta: { page: 1, limit: 5, total: 1 }, summary }
    vi.spyOn(api.reviews, 'listForRoom')
      .mockReturnValueOnce(new Promise((resolve) => { resolveInitial = resolve }))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(page)

    render(<RoomReviews roomId="room-test" />)
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải đánh giá')
    resolveInitial(page)
    await screen.findByText('Phòng tốt')

    // A rating filter exercises the same request path and exposes its retry UI.
    await userEvent.click(screen.getByRole('button', { name: '5 sao: 1 đánh giá' }))
    expect(await screen.findByRole('alert')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: /thử lại/i }))
    expect(await screen.findByText('Phòng tốt')).toBeVisible()
  })
})
