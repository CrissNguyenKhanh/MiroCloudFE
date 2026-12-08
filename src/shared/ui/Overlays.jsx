import { useId } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'
import { Button, IconButton } from './Button'
import { cn } from './cn'

export function Modal({
  open = true,
  onClose,
  title,
  eyebrow = '',
  subtitle = '',
  size = 'md',
  closeDisabled = false,
  footer = null,
  children,
  className = '',
}) {
  const titleId = useId()
  const dialogRef = useDialogAccessibility({ open, onClose, closeDisabled })

  if (!open) return null

  return (
    <div
      className="modal-backdrop ui-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !closeDisabled) onClose?.()
      }}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={cn('ui-modal', `ui-modal--${size}`, className)}
      >
        <div className="ui-modal__header">
          <div className="ui-modal__heading">
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            {title && <h2 id={titleId}>{title}</h2>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          <IconButton
            label="Đóng hộp thoại"
            onClick={onClose}
            disabled={closeDisabled}
          >
            <X size={18} aria-hidden="true" />
          </IconButton>
        </div>
        <div className="ui-modal__body">{children}</div>
        {footer && <div className="ui-modal__footer">{footer}</div>}
      </section>
    </div>
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  eyebrow = 'Xác nhận thao tác',
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  tone = 'danger',
  loading = false,
  error = '',
  details = null,
  children = null,
}) {
  if (!open) return null

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      eyebrow={eyebrow}
      size="sm"
      closeDisabled={loading}
      footer={(
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : tone === 'accent' ? 'accent' : 'primary'}
            onClick={onConfirm}
            loading={loading}
            disabled={loading}
          >
            {confirmLabel}
          </Button>
        </>
      )}
    >
      <div className="ui-confirm-body">
        {tone === 'danger' && (
          <div className="ui-confirm-banner ui-confirm-banner--danger">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>Thao tác này ảnh hưởng trực tiếp đến quyền truy cập tài khoản.</span>
          </div>
        )}
        {description && <p className="ui-confirm-desc">{description}</p>}
        {details && <div className="ui-confirm-details">{details}</div>}
        {children}
        {error && (
          <div className="form-alert form-alert--error" role="alert">
            {error}
          </div>
        )}
      </div>
    </Modal>
  )
}

export function Drawer({
  open,
  onClose,
  title,
  eyebrow = '',
  subtitle = '',
  side = 'right',
  size = 'md',
  closeLabel = 'Đóng ngăn chi tiết',
  closeDisabled = false,
  footer = null,
  children,
  className = '',
}) {
  const titleId = useId()
  const drawerRef = useDialogAccessibility({ open, onClose, closeDisabled })

  if (!open) return null

  return (
    <div
      className={cn('ui-drawer-backdrop', `ui-drawer-backdrop--${side}`)}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !closeDisabled) onClose?.()
      }}
    >
      <aside
        ref={drawerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={cn('ui-drawer', `ui-drawer--${side}`, `ui-drawer--${size}`, className)}
      >
        <div className="ui-drawer__header">
          <div className="ui-drawer__heading">
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            {title && <h2 id={titleId}>{title}</h2>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          <IconButton label={closeLabel} onClick={onClose} disabled={closeDisabled}>
            <X size={18} aria-hidden="true" />
          </IconButton>
        </div>
        <div className="ui-drawer__body">{children}</div>
        {footer && <div className="ui-drawer__footer">{footer}</div>}
      </aside>
    </div>
  )
}
