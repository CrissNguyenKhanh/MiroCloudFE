import { useEffect, useRef } from 'react'
import { cn } from './cn'

export function Dropdown({ open, onClose, trigger, align = 'right', className = '', menuClassName = '', children }) {
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined

    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        onClose?.()
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose, open])

  return (
    <div ref={containerRef} className={cn('ui-dropdown', className)}>
      {trigger}
      {open && (
        <div className={cn('ui-dropdown__menu', `ui-dropdown__menu--${align}`, menuClassName)}>
          {children}
        </div>
      )}
    </div>
  )
}

export function Tooltip({ content, children, className = '' }) {
  if (!content) return children
  return (
    <span className={cn('ui-tooltip-wrap', className)}>
      {children}
      <span className="ui-tooltip" role="tooltip">
        {content}
      </span>
    </span>
  )
}
