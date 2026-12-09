import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useToast } from './ToastContext';

const CompareContext = createContext(null);
const STORAGE_KEY = 'cloudstay:compare-room-ids:v1';
const MAX_COMPARE = 3;

function readIds() {
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? [...new Set(parsed.filter((id) => typeof id === 'string' && id))].slice(0, MAX_COMPARE) : [];
  } catch {return [];}
}

export function CompareProvider({ children }) {
  useCommerceTranslation("commerce");
  const [roomIds, setRoomIds] = useState(readIds);
  const { showToast } = useToast();

  useEffect(() => {
    try {window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(roomIds));} catch {/* Continue without session storage. */}
  }, [roomIds]);

  const add = useCallback((roomId) => {
    let added = false;
    setRoomIds((current) => {
      if (current.includes(roomId)) return current;
      if (current.length >= MAX_COMPARE) {
        showToast(commerceI18n.t("commerce:m32496a845a"), 'info');
        return current;
      }
      added = true;
      return [...current, roomId];
    });
    return added;
  }, [showToast]);
  const remove = useCallback((roomId) => setRoomIds((current) => current.filter((id) => id !== roomId)), []);
  const clear = useCallback(() => setRoomIds([]), []);
  const toggle = useCallback((roomId) => {
    if (roomIds.includes(roomId)) {remove(roomId);return false;}
    return add(roomId);
  }, [add, remove, roomIds]);
  const value = useMemo(() => ({ roomIds, add, remove, clear, toggle, maxCompare: MAX_COMPARE }), [roomIds, add, remove, clear, toggle]);
  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

export function useOptionalCompare() {
  return useContext(CompareContext);
}

export function useCompare() {
  const value = useContext(CompareContext);
  if (!value) throw new Error('useCompare must be used inside CompareProvider');
  return value;
}
