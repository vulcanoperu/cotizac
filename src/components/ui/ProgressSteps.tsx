import { m } from 'motion/react'
import { Check } from 'lucide-react'
import { SPRING } from '@/components/motion/tokens'
import { cn } from '@/utils/cn'

interface ProgressStepsProps {
  steps: string[]
  current: number // índice 0
  onStepClick?: (index: number) => void
}

/** Indicador de progreso del asistente. Los pasos completados permiten volver. */
export function ProgressSteps({ steps, current, onStepClick }: ProgressStepsProps) {
  return (
    <nav aria-label="Progreso">
      <p className="sr-only">
        Paso {current + 1} de {steps.length}: {steps[current]}
      </p>
      <ol className="flex items-center gap-2">
        {steps.map((label, i) => {
          const done = i < current
          const active = i === current
          const clickable = done && onStepClick
          const content = (
            <>
              <span
                className={cn(
                  'relative flex size-9 shrink-0 items-center justify-center rounded-full text-[0.9375rem] font-bold transition-colors duration-200',
                  done && 'bg-success text-white',
                  active && 'bg-primary text-on-primary shadow-[0_0_0_5px_var(--c-primary-soft)]',
                  !done && !active && 'bg-surface-2 text-ink-2 ring-1 ring-line-strong',
                )}
              >
                {done ? <Check className="size-5" strokeWidth={3} aria-hidden="true" /> : i + 1}
              </span>
              <span className={cn('hidden text-[0.9375rem] font-semibold md:inline', active ? 'text-ink' : 'text-ink-2')}>{label}</span>
            </>
          )
          return (
            <li key={label} className="flex flex-1 items-center gap-2 last:flex-none" aria-current={active ? 'step' : undefined}>
              {clickable ? (
                <button type="button" onClick={() => onStepClick(i)} className="flex items-center gap-2 rounded-full pr-2" aria-label={`Volver al paso ${i + 1}: ${label}`}>
                  {content}
                </button>
              ) : (
                <span className="flex items-center gap-2">{content}</span>
              )}
              {i < steps.length - 1 && (
                <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
                  <m.span
                    className="absolute inset-y-0 left-0 rounded-full bg-success"
                    initial={false}
                    animate={{ width: done ? '100%' : '0%' }}
                    transition={SPRING.soft}
                  />
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
