import { m } from 'motion/react'
import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { SPRING } from '@/components/motion/tokens'
import { cn } from '@/utils/cn'

export interface SegmentOption<T extends string> {
  value: T
  label: string
  icon?: ReactNode
}

interface SegmentedProps<T extends string> {
  label: string
  hideLabel?: boolean
  value: T
  options: SegmentOption<T>[]
  onChange: (value: T) => void
  size?: 'md' | 'lg'
  className?: string
  hint?: string
  /** En pantallas pequeñas reparte las opciones en 2 columnas */
  wrapOnMobile?: boolean
}

/**
 * Control segmentado accesible (role="radiogroup", flechas para moverse).
 * Sustituye a selectores cuando hay 2–4 opciones: todo visible, sin menús.
 */
export function Segmented<T extends string>({ label, hideLabel, value, options, onChange, size = 'md', className, hint, wrapOnMobile }: SegmentedProps<T>) {
  const groupId = useId()
  const refs = useRef<Array<HTMLButtonElement | null>>([])

  const onKey = (e: KeyboardEvent, index: number) => {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const next = (index + dir + options.length) % options.length
    onChange(options[next]!.value)
    refs.current[next]?.focus()
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <span id={`${groupId}-label`} className={cn('text-[0.9375rem] font-semibold text-ink', hideLabel && 'sr-only')}>
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={`${groupId}-label`}
        className={cn('relative w-full gap-1 rounded-[18px] border border-line bg-surface-2 p-1', wrapOnMobile ? 'grid grid-cols-2 sm:flex' : 'flex')}
      >
        {options.map((opt, i) => {
          const selected = opt.value === value
          return (
            <button
              key={opt.value}
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(opt.value)}
              onKeyDown={(e) => onKey(e, i)}
              className={cn(
                'relative flex min-w-0 flex-1 items-center justify-center gap-2 rounded-[14px] px-2 font-semibold transition-colors duration-150',
                size === 'lg' ? 'h-14 text-base' : 'h-11 text-[0.9375rem]',
                selected ? 'text-ink' : 'text-ink-2 hover:text-ink',
              )}
            >
              {selected && (
                <m.span
                  layoutId={`seg-${groupId}`}
                  transition={SPRING.snappy}
                  className="absolute inset-0 rounded-[14px] bg-surface shadow-[0_1px_2px_rgb(32_36_56/0.08),0_4px_12px_-4px_rgb(32_36_56/0.14)] ring-1 ring-line"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10 flex items-center gap-2 truncate">
                {opt.icon}
                {opt.label}
              </span>
            </button>
          )
        })}
      </div>
      {hint && <p className="text-[0.9375rem] text-ink-2">{hint}</p>}
    </div>
  )
}
