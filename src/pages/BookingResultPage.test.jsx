import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import BookingResultPage from './BookingResultPage'

vi.mock('../api', () => ({ api: { bookings: { getById: vi.fn().mockResolvedValue({ id: 'book-1', code: 'BK-01', status: 'confirmed', checkInDate: '2028-06-10', checkOutDate: '2028-06-12', nights: 2, guests: 2, totalPrice: 2_000_000 }) } } }))
vi.mock('../components/payments/PaymentPanel', () => ({ default: () => <div>Payment panel</div> }))
vi.mock('../contexts/ToastContext', () => ({ useToast: () => ({ showToast: vi.fn() }) }))

describe('BookingResultPage detail link', () => {
  it('links the result to the booking detail route', async () => {
    render(<MemoryRouter initialEntries={['/booking/success/book-1']}><Routes><Route path="/booking/success/:bookingId" element={<BookingResultPage />} /></Routes></MemoryRouter>)
    const link = await screen.findByRole('link', { name: 'Xem chi tiết đơn' })
    expect(link).toHaveAttribute('href', '/bookings/book-1')
  })
})
