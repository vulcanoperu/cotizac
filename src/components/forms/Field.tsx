import { m, useAnimationControls } from 'motion/react'
import { useEffect, useId, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { CircleAlert } from 'lucide-react'
import { shake } from '@/components/motion/tokens'
import { cn } from '@/utils/cn'

export const controlClass =
  'w-full rounded-control border bg-surface px-4 text-[1.0625rem] text-ink placeholder:text-ink-3 ' +
  'transition-[border-color,box-shadow] duration-150 outline-none ' +
  'focus:border-primary focus:shadow-[0_0_0_4px_var(--c-primary-soft)]'

interface FieldShellProps {
  id: string
  label: string
  hint?: string
  error?: string
  optional?: boolean
  children: ReactNode
  className?: string
  hideLabel?: boolean
}

/** Envoltura de campo: etiqueta visible, ayuda y error en lenguaje natural. */
export function FieldShell({ id, label, hint, error, optional, children, className, hideLabel }: FieldShellProps) {
  // El campo "tiembla" cuando aparece o cambia un error. Sin volver a montarlo: así el campo
  // conserva el foco y lo escrito (antes se recreaba con una key y el foco saltaba).
  const controls = useAnimationControls()
  useEffect(() => {
    if (error) void controls.start(shake)
  }, [error, controls])
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className={cn('flex items-baseline gap-2 text-[0.9375rem] font-semibold text-ink', hideLabel && 'sr-only')}>
        {label}
        {optional && <span className="text-sm font-medium text-ink-3">(opcional)</span>}
      </label>
      <m.div animate={controls}>
        {children}
      </m.div>
      {error ? (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-[0.9375rem] font-medium text-danger">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[0.9375rem] text-ink-2">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

function describedBy(id: string, error?: string, hint?: string) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined
}

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string
  hint?: string
  error?: string
  optional?: boolean
  leading?: ReactNode
  trailing?: ReactNode
  hideLabel?: boolean
  ref?: Ref<HTMLInputElement>
  containerClassName?: string
}

export function TextField({ label, hint, error, optional, leading, trailing, hideLabel, className, containerClassName, id, ref, ...rest }: TextFieldProps) {
  const autoId = useId()
  const fieldId = id ?? autoId
  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error} optional={optional} hideLabel={hideLabel} className={containerClassName}>
      <div className="relative">
        {leading && <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-ink-2">{leading}</span>}
        <input
          id={fieldId}
          ref={ref}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fieldId, error, hint)}
          className={cn(
            controlClass,
            'h-14',
            leading ? 'pl-12' : '',
            trailing ? 'pr-14' : '',
            error ? 'border-danger' : 'border-line-strong',
            className,
          )}
          {...rest}
        />
        {trailing && <span className="absolute inset-y-0 right-2 flex items-center">{trailing}</span>}
      </div>
    </FieldShell>
  )
}

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  hint?: string
  error?: string
  optional?: boolean
  ref?: Ref<HTMLTextAreaElement>
}

export function TextArea({ label, hint, error, optional, className, id, ref, rows = 3, ...rest }: TextAreaProps) {
  const autoId = useId()
  const fieldId = id ?? autoId
  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error} optional={optional}>
      <textarea
        id={fieldId}
        ref={ref}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, error, hint)}
        className={cn(controlClass, 'resize-y py-3.5 leading-relaxed', error ? 'border-danger' : 'border-line-strong', className)}
        {...rest}
      />
    </FieldShell>
  )
}

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  hint?: string
  error?: string
  optional?: boolean
  hideLabel?: boolean
  ref?: Ref<HTMLSelectElement>
}

export function SelectField({ label, hint, error, optional, hideLabel, className, id, ref, children, ...rest }: SelectFieldProps) {
  const autoId = useId()
  const fieldId = id ?? autoId
  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error} optional={optional} hideLabel={hideLabel}>
      <div className="relative">
        <select
          id={fieldId}
          ref={ref}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fieldId, error, hint)}
          className={cn(controlClass, 'h-14 appearance-none pr-12', error ? 'border-danger' : 'border-line-strong', className)}
          {...rest}
        >
          {children}
        </select>
        <svg className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-ink-2" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M5 7.5l5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </FieldShell>
  )
}
