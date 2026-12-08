import { m } from 'motion/react'
import { SPRING } from '@/components/motion/tokens'
import { cn } from '@/utils/cn'

interface UsageMeterProps {
  label: string
  used: number
  limit: number
  unit: string
}

/** Indicador de consumo del plan, fácil de leer: texto + barra + color de estado. */
export function UsageMeter({ label, used, limit, unit }: UsageMeterProps) {
  const ratio = limit > 0 ? Math.min(1, used / limit) : 0
  const pct = Math.round(ratio * 100)
  const tone = ratio >= 1 ? 'danger' : ratio >= 0.8 ? 'warning' : 'ok'
  const remaining = Math.max(0, limit - used)
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold text-ink">{label}</span>
        <span className="tabular text-[0.9375rem] text-ink-2">
          <strong className="text-lg text-ink">{used.toLocaleString('es-PE')}</strong> de {limit.toLocaleString('es-PE')}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={used}
        aria-valuetext={`${used} de ${limit} ${unit}`}
        className="h-3 overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-line"
      >
        <m.div
          className={cn('h-full rounded-full', tone === 'danger' ? 'bg-danger' : tone === 'warning' ? 'bg-accent' : 'bg-primary')}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={SPRING.soft}
        />
      </div>
      <p className={cn('text-[0.9375rem]', tone === 'danger' ? 'font-semibold text-danger' : tone === 'warning' ? 'font-semibold text-warning' : 'text-ink-2')}>
        {tone === 'danger' ? `Llegaste al límite de ${unit}.` : `Te quedan ${remaining.toLocaleString('es-PE')} ${unit}.`}
      </p>
    </div>
  )
}
