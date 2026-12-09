import { useTranslation as useCommerceTranslation } from 'react-i18next'
import commerceI18n from '../i18n'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useToast } from './ToastContext'

const CompareContext = createContext(null)
const STORAGE_KEY = 'cloudstay:compare-room-ids:v1'
const MAX_COMPARE = 3

function readIds() {
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) || '[]')
    return Array.isArray(parsed) ? [...new Set(parsed.filter((id) => typeof id === 'string' && id))].slice(0, MAX_COMPARE) : []
  } catch { return [] }
}

export function CompareProvider({ children }) {
  useCommerceTranslation('commerce')
  const [roomIds, setRoomIds] = useState(readIds)
  const roomIdsRef = useRef(roomIds)
  const { showToast } = useToast()

  useEffect(() => {
    roomIdsRef.current = roomIds
    try { window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(roomIds)) } catch { /* Continue without session storage. */ }
  }, [roomIds])

  const add = useCallback((roomId) => {
    if (typeof roomId !== 'string' || !roomId) return false
    const current = roomIdsRef.current
    if (current.includes(roomId)) return false
    if (current.length >= MAX_COMPARE) {
      showToast(commerceI18n.t('commerce:m32496a845a'), 'info')
      return false
    }
    const next = [...current, roomId]
    roomIdsRef.current = next
    setRoomIds(next)
    return true
  }, [showToast])

  const remove = useCallback((roomId) => {
    const next = roomIdsRef.current.filter((id) => id !== roomId)
    roomIdsRef.current = next
    setRoomIds(next)
  }, [])

  const clear = useCallback(() => {
    roomIdsRef.current = []
    setRoomIds([])
  }, [])

  const replace = useCallback((ids) => {
    const next = [...new Set(ids.filter((id) => typeof id === 'string' && id))].slice(0, MAX_COMPARE)
    roomIdsRef.current = next
    setRoomIds(next)
  }, [])

  const toggle = useCallback((roomId) => {
    if (roomIdsRef.current.includes(roomId)) { remove(roomId); return false }
    return add(roomId)
  }, [add, remove])

  const value = useMemo(
    () => ({ roomIds, add, remove, clear, replace, toggle, maxCompare: MAX_COMPARE }),
    [roomIds, add, remove, clear, replace, toggle],
  )
  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
}

export function useOptionalCompare() {
  return useContext(CompareContext)
}

export function useCompare() {
  const value = useContext(CompareContext)
  if (!value) throw new Error('useCompare must be used inside CompareProvider')
  return value
}
