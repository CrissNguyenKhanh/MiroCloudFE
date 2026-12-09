import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api'
import { CompareProvider, useCompare } from '../contexts/CompareContext'
import { ToastProvider } from '../contexts/ToastContext'
import ComparePage from './ComparePage'

vi.mock('../api', () => ({
  api: { rooms: { getById: vi.fn() } },
}))

function SelectedRooms() {
  const { roomIds } = useCompare()
  return <output aria-label="Selected rooms">{roomIds.join(',')}</output>
}

describe('ComparePage', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    api.rooms.getById.mockImplementation(async (id) => ({
      id,
      name: id === 'room-1' ? 'Deluxe' : 'Suite',
      roomNumber: id === 'room-1' ? '101' : '102',
      pricePerNight: 1_000_000,
      capacity: 2,
      amenities: [],
    }))
  })

  it('loads URL selections into the shared comparison state and removes them from both', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/compare?rooms=room-1,room-2']}>
        <ToastProvider>
          <CompareProvider>
            <SelectedRooms />
            <Routes><Route path="/compare" element={<ComparePage />} /></Routes>
          </CompareProvider>
        </ToastProvider>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'So sánh phòng' })).toBeVisible()
    expect(screen.getByLabelText('Selected rooms')).toHaveTextContent('room-1,room-2')
    await user.click(screen.getByRole('button', { name: 'Bỏ Suite khỏi so sánh' }))

    await waitFor(() => expect(screen.getByLabelText('Selected rooms')).toHaveTextContent('room-1'))
    expect(await screen.findByRole('heading', { name: 'Cần ít nhất 2 phòng để so sánh' })).toBeVisible()
  })
})
