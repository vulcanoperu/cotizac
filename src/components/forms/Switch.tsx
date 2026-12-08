import { m } from 'motion/react'
import { useId, type ReactNode } from 'react'
import { SPRING } from '@/components/motion/tokens'
import { cn } from '@/utils/cn'

interface SwitchProps {
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
  icon?: ReactNode
}

/** Interruptor accesible (role="switch") con fila completa clicable. */
export function Switch({ label, description, checked, onChange, icon }: SwitchProps) {
  const id = useId()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${id}-l`}
      aria-describedby={description ? `${id}-d` : undefined}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center gap-4 rounded-[20px] px-4 py-4 text-left transition-colors hover:bg-surface-2"
    >
      {icon && <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span id={`${id}-l`} className="block font-semibold text-ink">
          {label}
        </span>
        {description && (
          <span id={`${id}-d`} className="block text-[0.9375rem] text-ink-2">
            {description}
          </span>
        )}
      </span>
      <span
        className={cn(
          'relative flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors duration-200',
          checked ? 'bg-primary' : 'bg-line-strong',
        )}
        aria-hidden="true"
      >
        <m.span
          layout
          transition={SPRING.snappy}
          className={cn('size-6 rounded-full bg-white shadow-md', checked ? 'ml-auto' : '')}
        />
      </span>
      <span className="sr-only">{checked ? 'Activado' : 'Desactivado'}</span>
    </button>
  )
}
