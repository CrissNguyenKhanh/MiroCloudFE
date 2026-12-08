import { forwardRef, useState } from 'react'
import { Eye, EyeOff, Search, X } from 'lucide-react'
import { cn } from './cn'

export const Input = forwardRef(function Input(
  { leftIcon = null, rightElement = null, invalid = false, className = '', wrapperClassName = '', ...props },
  ref,
) {
  if (!leftIcon && !rightElement) {
    return (
      <input
        ref={ref}
        className={cn('ui-input', invalid && 'ui-input--invalid', className)}
        aria-invalid={invalid || undefined}
        {...props}
      />
    )
  }

  return (
    <div className={cn('ui-input-group', invalid && 'ui-input-group--invalid', wrapperClassName)}>
      {leftIcon && (
        <span className="ui-input-group__icon" aria-hidden="true">
          {leftIcon}
        </span>
      )}
      <input
        ref={ref}
        className={cn(
          'ui-input',
          leftIcon && 'ui-input--with-left',
          rightElement && 'ui-input--with-right',
          invalid && 'ui-input--invalid',
          className,
        )}
        aria-invalid={invalid || undefined}
        {...props}
      />
      {rightElement && <div className="ui-input-group__right">{rightElement}</div>}
    </div>
  )
})

export const PasswordInput = forwardRef(function PasswordInput(
  { invalid = false, className = '', ...props },
  ref,
) {
  const [visible, setVisible] = useState(false)

  return (
    <Input
      ref={ref}
      type={visible ? 'text' : 'password'}
      invalid={invalid}
      className={className}
      rightElement={(
        <button
          type="button"
          className="ui-password-toggle"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
        </button>
      )}
      {...props}
    />
  )
})

export const Select = forwardRef(function Select(
  { invalid = false, className = '', options = null, children, ...props },
  ref,
) {
  return (
    <select
      ref={ref}
      className={cn('ui-select', invalid && 'ui-input--invalid', className)}
      aria-invalid={invalid || undefined}
      {...props}
    >
      {options
        ? options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))
        : children}
    </select>
  )
})

export const Textarea = forwardRef(function Textarea(
  { invalid = false, className = '', maxLength, showCount = false, value = '', ...props },
  ref,
) {
  return (
    <div className="ui-textarea-wrap">
      <textarea
        ref={ref}
        value={value}
        maxLength={maxLength}
        className={cn('ui-textarea', invalid && 'ui-input--invalid', className)}
        aria-invalid={invalid || undefined}
        {...props}
      />
      {showCount && maxLength && (
        <small className="character-count">
          {String(value ?? '').length}/{maxLength}
        </small>
      )}
    </div>
  )
})

export const SearchInput = forwardRef(function SearchInput(
  { value = '', onChange, onClear, placeholder = 'Tìm kiếm…', className = '', ...props },
  ref,
) {
  return (
    <Input
      ref={ref}
      type="search"
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className={cn('ui-search-input', className)}
      leftIcon={<Search size={17} />}
      rightElement={
        value && onClear ? (
          <button
            type="button"
            className="ui-password-toggle"
            onClick={onClear}
            aria-label="Xóa từ khóa tìm kiếm"
          >
            <X size={15} aria-hidden="true" />
          </button>
        ) : null
      }
      {...props}
    />
  )
})
