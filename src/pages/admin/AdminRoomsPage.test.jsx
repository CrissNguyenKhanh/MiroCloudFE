import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import AdminRoomsPage from './AdminRoomsPage'

const mocks = vi.hoisted(() => ({
  adminList: vi.fn(),
  futureBookings: vi.fn(),
  toggleBookable: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  amenitiesList: vi.fn(),
  showToast: vi.fn(),
}))

vi.mock('../../api', () => ({
  api: {
    rooms: {
      adminList: mocks.adminList,
      futureBookings: mocks.futureBookings,
      toggleBookable: mocks.toggleBookable,
      create: mocks.create,
      update: mocks.update,
    },
    amenities: { list: mocks.amenitiesList },
  },
}))

vi.mock('../../contexts/ToastContext', () => ({
  useToast: () => ({ showToast: mocks.showToast }),
}))

const inactiveRoom = {
  id: 'room-2',
  roomNumber: '102',
  name: 'Garden Suite',
  type: 'suite',
  pricePerNight: 2_500_000,
  capacity: 2,
  floor: 1,
  palette: ['#234'],
  amenities: [],
  isBookable: false,
}

describe('AdminRoomsPage inventory', () => {
  beforeEach(() => {
    mocks.adminList.mockReset()
    mocks.futureBookings.mockReset()
    mocks.toggleBookable.mockReset()
    mocks.create.mockReset()
    mocks.update.mockReset()
    mocks.amenitiesList.mockReset().mockResolvedValue({ data: [{ name: 'Wi-Fi', roomCount: 3 }] })
    mocks.showToast.mockReset()
  })

  it('renders an inactive room and keeps it visible after reactivation', async () => {
    mocks.adminList.mockResolvedValue({ data: [inactiveRoom] })
    mocks.toggleBookable.mockResolvedValue({ ...inactiveRoom, isBookable: true })

    render(<AdminRoomsPage />)

    expect(await screen.findByText('Garden Suite')).toBeVisible()
    expect(within(screen.getByRole('row', { name: /Garden Suite/ })).getByText('Tạm ngừng')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Nhận đặt lại Garden Suite' }))

    await waitFor(() => expect(mocks.toggleBookable).toHaveBeenCalledWith('room-2', true))
    expect(screen.getByText('Garden Suite')).toBeVisible()
    expect(within(screen.getByRole('row', { name: /Garden Suite/ })).getByText('Đang nhận đặt')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Ngừng nhận đặt Garden Suite' })).toBeVisible()
  })

  it('filters the inventory by active status', async () => {
    mocks.adminList.mockResolvedValue({ data: [inactiveRoom, { ...inactiveRoom, id: 'room-1', roomNumber: '101', name: 'City Room', isBookable: true }] })
    render(<AdminRoomsPage />)

    expect(await screen.findByText('Garden Suite')).toBeVisible()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Room status filter' }), 'inactive')
    expect(screen.getByText('Garden Suite')).toBeVisible()
    expect(screen.queryByText('City Room')).not.toBeInTheDocument()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Room status filter' }), 'active')
    expect(screen.getByText('City Room')).toBeVisible()
    expect(screen.queryByText('Garden Suite')).not.toBeInTheDocument()
  })

  it('creates a room from the validated form payload', async () => {
    const createdRoom = { id: 'room-new', name: 'New Room', roomNumber: '501', type: 'deluxe', pricePerNight: 1500000, capacity: 2, isBookable: true }
    mocks.adminList.mockResolvedValue({ data: [] })
    mocks.create.mockResolvedValue(createdRoom)
    render(<AdminRoomsPage />)

    await userEvent.click(await screen.findByRole('button', { name: /Thêm phòng/ }))
    const textboxes = screen.getAllByRole('textbox')
    await userEvent.type(textboxes[1], 'New Room')
    await userEvent.type(textboxes[2], '501')
    await userEvent.click(screen.getByRole('button', { name: /Lưu phòng/ }))

    await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
      name: 'New Room',
      roomNumber: '501',
      pricePerNight: 1500000,
      capacity: 2,
      amenities: ['Wi-Fi tốc độ cao', 'Smart TV'],
    })))
    expect(await screen.findByText('New Room')).toBeVisible()
  })

  it('rejects room values beyond the backend capacity limit', async () => {
    mocks.adminList.mockResolvedValue({ data: [] })
    render(<AdminRoomsPage />)

    await userEvent.click(await screen.findByRole('button', { name: /Thêm phòng/ }))
    const textboxes = screen.getAllByRole('textbox')
    await userEvent.type(textboxes[1], 'New Room')
    await userEvent.type(textboxes[2], '501')
    await userEvent.clear(screen.getAllByRole('spinbutton')[1])
    await userEvent.type(screen.getAllByRole('spinbutton')[1], '1001')
    await userEvent.click(screen.getByRole('button', { name: /Lưu phòng/ }))

    expect(await screen.findByText('Sức chứa tối đa 1.000.')).toBeVisible()
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('adds amenity tags, ignores case-insensitive duplicates, and removes a tag', async () => {
    mocks.adminList.mockResolvedValue({ data: [] })
    mocks.create.mockResolvedValue({ id: 'room-new', name: 'New Room', roomNumber: '501' })
    render(<AdminRoomsPage />)
    await userEvent.click(await screen.findByRole('button', { name: /Thêm phòng/ }))
    await userEvent.type(screen.getByLabelText('Tên phòng'), 'New Room')
    await userEvent.type(screen.getByLabelText('Số phòng'), '501')
    const input = screen.getByLabelText('Tiện nghi')
    await userEvent.type(input, ' WIFI, wifi')
    await userEvent.keyboard('{Enter}')
    await userEvent.click(screen.getByRole('button', { name: 'Xóa Smart TV' }))
    await userEvent.click(screen.getByRole('button', { name: /Lưu phòng/ }))
    await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ amenities: ['Wi-Fi tốc độ cao', 'WIFI'] })))
  })

  it('adds an amenity from API suggestions to the amenities array', async () => {
    mocks.adminList.mockResolvedValue({ data: [] })
    mocks.amenitiesList.mockResolvedValue({ data: [{ name: 'Wi-Fi', roomCount: 3 }] })
    mocks.create.mockResolvedValue({ id: 'room-new', name: 'New Room', roomNumber: '501' })
    render(<AdminRoomsPage />)
    await userEvent.click(await screen.findByRole('button', { name: /Thêm phòng/ }))
    await userEvent.type(screen.getByLabelText('Tên phòng'), 'New Room')
    await userEvent.type(screen.getByLabelText('Số phòng'), '501')
    await userEvent.click(await screen.findByRole('button', { name: /Wi-Fi 3/ }))
    await userEvent.click(screen.getByRole('button', { name: /Lưu phòng/ }))
    await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ amenities: ['Wi-Fi tốc độ cao', 'Smart TV', 'Wi-Fi'] })))
  })

  it('warns before deactivation when confirmed bookings remain', async () => {
    const activeRoom = { ...inactiveRoom, id: 'room-1', roomNumber: '101', name: 'City Room', isBookable: true }
    mocks.adminList.mockResolvedValue({ data: [activeRoom] })
    mocks.futureBookings.mockResolvedValue([{ bookingCode: 'CS-FUTURE1', checkInDate: '2027-01-10', checkOutDate: '2027-01-12' }])
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<AdminRoomsPage />)

    const deactivate = await waitFor(() => {
      const button = screen.getAllByRole('button').filter((candidate) => candidate.getAttribute('aria-label')?.includes('City Room')).at(-1)
      expect(button).toBeTruthy()
      return button
    })
    await userEvent.click(deactivate)

    expect(mocks.futureBookings).toHaveBeenCalledWith('room-1')
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('CS-FUTURE1'))
    expect(mocks.toggleBookable).not.toHaveBeenCalled()
    confirm.mockRestore()
  })
})
