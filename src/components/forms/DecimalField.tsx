import { useId } from 'react'
import { sanitizeDecimalInput } from '@/lib/currency/money'
import { cn } from '@/utils/cn'
import { controlClass, FieldShell } from './Field'

interface DecimalFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  maxDecimals?: number
  prefix?: string
  suffix?: string
  hint?: string
  error?: string
  optional?: boolean
  hideLabel?: boolean
  placeholder?: string
  size?: 'md' | 'lg'
  className?: string
  id?: string
  onBlur?: () => void
}

/**
 * Campo numérico/monetario. Usa inputMode="decimal" (teclado numérico en móvil),
 * acepta coma o punto y nunca convierte a number: el valor es un string decimal.
 */
export function DecimalField({
  label,
  value,
  onChange,
  maxDecimals = 2,
  prefix,
  suffix,
  hint,
  error,
  optional,
  hideLabel,
  placeholder = '0',
  size = 'lg',
  className,
  id,
  onBlur,
}: DecimalFieldProps) {
  const autoId = useId()
  const fieldId = id ?? autoId
  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error} optional={optional} hideLabel={hideLabel} className={className}>
      <div className="relative">
        {prefix && (
          <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center font-semibold text-ink-2" aria-hidden="true">
            {prefix}
          </span>
        )}
        <input
          id={fieldId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(sanitizeDecimalInput(e.target.value, maxDecimals))}
          onBlur={onBlur}
          onFocus={(e) => e.currentTarget.select()}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
          className={cn(
            controlClass,
            'tabular text-right font-semibold',
            size === 'lg' ? 'h-14' : 'h-12',
            prefix ? (prefix.length > 2 ? 'pl-14' : 'pl-11') : '',
            suffix ? 'pr-11' : '',
            error ? 'border-danger' : 'border-line-strong',
          )}
        />
        {suffix && (
          <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center font-semibold text-ink-2" aria-hidden="true">
            {suffix}
          </span>
        )}
      </div>
    </FieldShell>
  )
}
