import { useEffect, useState } from 'react'
import { resolveAvatarUrl } from '../../api/http/mapping'
import { cn } from './cn'

function computeInitials(name, email) {
  const source = String(name || '').trim()
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase()
    }
    return parts[0].slice(0, 2).toUpperCase()
  }
  const fallback = String(email || '').trim()
  return fallback ? fallback.charAt(0).toUpperCase() : 'C'
}

export function Avatar({ src = null, name = '', email = '', size = 'md', className = '' }) {
  const [failed, setFailed] = useState(false)

  const resolvedSrc = resolveAvatarUrl(src)

  useEffect(() => {
    setFailed(false)
  }, [resolvedSrc])

  const initials = computeInitials(name, email)
  const label = name || email || 'Tài khoản CloudStay'
  const showImage = Boolean(resolvedSrc) && !failed

  return (
    <span className={cn('ui-avatar', `ui-avatar--${size}`, className)} aria-label={label}>
      {showImage ? (
        <img
          src={resolvedSrc}
          alt={label}
          onError={() => setFailed(true)}
          referrerPolicy="no-referrer"
        />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </span>
  )
}
