import { describe, expect, it } from 'vitest'
import {
  ACCOUNT_ROLES,
  canRoleAccessPath,
  getDefaultRouteForRole,
  getPermissionsForRole,
  hasAnyRole,
  hasPermission,
  isSafeInternalReturnUrl,
  normalizeRole,
  PERMISSIONS,
  resolvePostLoginDestination,
  ROLES,
  STAFF_ROLES,
  toApiRole,
} from './rbac'

describe('CloudStay RBAC & role normalization', () => {
  it('normalizes legacy USER -> customer and supports all 6 account roles', () => {
    expect(normalizeRole('USER')).toBe(ROLES.CUSTOMER)
    expect(normalizeRole('user')).toBe(ROLES.CUSTOMER)
    expect(normalizeRole('CUSTOMER')).toBe(ROLES.CUSTOMER)
    expect(normalizeRole('RECEPTIONIST')).toBe(ROLES.RECEPTIONIST)
    expect(normalizeRole('HOUSEKEEPING')).toBe(ROLES.HOUSEKEEPING)
    expect(normalizeRole('SUPPORT')).toBe(ROLES.SUPPORT)
    expect(normalizeRole('MANAGER')).toBe(ROLES.MANAGER)
    expect(normalizeRole('ADMIN')).toBe(ROLES.ADMIN)
    expect(ACCOUNT_ROLES).toHaveLength(6)
    expect(STAFF_ROLES).toEqual(['receptionist', 'housekeeping', 'support', 'manager'])
  })

  it('denies invalid or unknown roles by default', () => {
    expect(normalizeRole('SUPERUSER')).toBeNull()
    expect(normalizeRole('GUEST')).toBeNull()
    expect(normalizeRole('')).toBeNull()
    expect(normalizeRole(null)).toBeNull()
    expect(hasPermission('SUPERUSER', PERMISSIONS.DASHBOARD_READ)).toBe(false)
    expect(hasAnyRole('UNKNOWN', [ROLES.ADMIN])).toBe(false)
  })

  it('maps backend permissions accurately across roles', () => {
    expect(hasPermission('customer', PERMISSIONS.BOOKINGS_CREATE)).toBe(true)
    expect(hasPermission('customer', PERMISSIONS.DASHBOARD_READ)).toBe(false)
    expect(hasPermission('manager', PERMISSIONS.ROOMS_MANAGE)).toBe(true)
    expect(hasPermission('manager', PERMISSIONS.SETTINGS_MANAGE)).toBe(false)
    expect(hasPermission('manager', PERMISSIONS.STAFF_CREATE)).toBe(false)
    expect(hasPermission('housekeeping', PERMISSIONS.HOUSEKEEPING_UPDATE)).toBe(true)
    expect(hasPermission('housekeeping', PERMISSIONS.PAYMENTS_READ)).toBe(false)
    expect(hasPermission('admin', PERMISSIONS.AUDIT_READ)).toBe(true)
    expect(getPermissionsForRole('guest')).toEqual([
      PERMISSIONS.ROOMS_READ,
      PERMISSIONS.SETTINGS_READ_PUBLIC,
    ])
    expect(toApiRole('user')).toBe('CUSTOMER')
  })

  it('resolves role-based destinations and blocks unsafe return URLs', () => {
    expect(getDefaultRouteForRole('customer')).toBe('/')
    expect(getDefaultRouteForRole('admin')).toBe('/admin')
    expect(getDefaultRouteForRole('manager')).toBe('/operations')
    expect(getDefaultRouteForRole('receptionist')).toBe('/operations')
    expect(getDefaultRouteForRole('housekeeping')).toBe('/operations/housekeeping')
    expect(getDefaultRouteForRole('support')).toBe('/support')

    expect(isSafeInternalReturnUrl('/rooms?guests=2')).toBe(true)
    expect(isSafeInternalReturnUrl('/account/security')).toBe(true)
    expect(isSafeInternalReturnUrl('//evil.example.com')).toBe(false)
    expect(isSafeInternalReturnUrl('https://evil.example.com')).toBe(false)
    expect(isSafeInternalReturnUrl('/login')).toBe(false)
    expect(isSafeInternalReturnUrl('/register?next=/admin')).toBe(false)
    expect(isSafeInternalReturnUrl('/forbidden')).toBe(false)

    expect(canRoleAccessPath('customer', '/admin')).toBe(false)
    expect(canRoleAccessPath('housekeeping', '/operations/reception')).toBe(false)
    expect(canRoleAccessPath('housekeeping', '/operations/logs')).toBe(false)
    expect(canRoleAccessPath('receptionist', '/operations/reception')).toBe(true)
    expect(canRoleAccessPath('receptionist', '/operations/stays')).toBe(true)
    expect(canRoleAccessPath('manager', '/operations/logs')).toBe(true)

    expect(resolvePostLoginDestination('manager', 'https://evil.com')).toBe('/operations')
    expect(resolvePostLoginDestination('receptionist', '/account')).toBe('/account')
    expect(resolvePostLoginDestination('housekeeping', '/forbidden')).toBe('/operations/housekeeping')
    expect(resolvePostLoginDestination('customer', '/admin')).toBe('/admin')
  })
})
