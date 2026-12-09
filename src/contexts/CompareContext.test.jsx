import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CompareProvider, useCompare } from './CompareContext'
import { ToastProvider } from './ToastContext'

function CompareControls() {
  const { roomIds, add, remove } = useCompare()
  return (
    <>
      <output aria-label="Selected rooms">{roomIds.join(',')}</output>
      {['room-1', 'room-2', 'room-3', 'room-4'].map((id) => (
        <button type="button" key={id} onClick={() => add(id)}>{id}</button>
      ))}
      <button type="button" onClick={() => remove('room-2')}>remove-room-2</button>
    </>
  )
}

describe('CompareContext', () => {
  it('keeps selections unique, caps them at three, and can remove a selected room', () => {
    window.sessionStorage.clear()
    render(<ToastProvider><CompareProvider><CompareControls /></CompareProvider></ToastProvider>)

    fireEvent.click(screen.getByRole('button', { name: 'room-1' }))
    fireEvent.click(screen.getByRole('button', { name: 'room-1' }))
    fireEvent.click(screen.getByRole('button', { name: 'room-2' }))
    fireEvent.click(screen.getByRole('button', { name: 'room-3' }))
    fireEvent.click(screen.getByRole('button', { name: 'room-4' }))

    expect(screen.getByLabelText('Selected rooms')).toHaveTextContent('room-1,room-2,room-3')
    expect(screen.getByText('Chỉ so sánh tối đa 3 phòng.')).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'remove-room-2' }))
    expect(screen.getByLabelText('Selected rooms')).toHaveTextContent('room-1,room-3')
  })
})
