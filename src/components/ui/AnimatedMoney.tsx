import { animate } from 'motion/react'
import { useEffect, useRef } from 'react'
import { formatAmount, CURRENCY_SYMBOL } from '@/lib/currency/format'
import { prefersReducedMotion } from '@/stores/preferences'
import type { Currency } from '@/types/domain'
import { cn } from '@/utils/cn'
import { DURATION, EASE } from '@/components/motion/tokens'

interface AnimatedMoneyProps {
  value: string
  currency: Currency
  className?: string
  symbolClassName?: string
}

/**
 * Contador monetario (400 ms). La animación es solo visual: el último fotograma
 * SIEMPRE muestra el string exacto calculado con decimal.js.
 * Los lectores de pantalla reciben únicamente el valor final.
 */
export function AnimatedMoney({ value, currency, className, symbolClassName }: AnimatedMoneyProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const prev = useRef(value)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const from = Number(prev.current)
    const to = Number(value)
    prev.current = value
    if (prefersReducedMotion() || from === to || !Number.isFinite(from)) {
      el.textContent = formatAmount(value)
      return
    }
    const controls = animate(from, to, {
      duration: DURATION.money,
      ease: EASE.out,
      onUpdate: (v) => {
        el.textContent = formatAmount(v.toFixed(2))
      },
      onComplete: () => {
        el.textContent = formatAmount(value)
      },
    })
    return () => {
      controls.stop()
      el.textContent = formatAmount(value)
    }
  }, [value])

  return (
    <span className={cn('tabular inline-flex items-baseline gap-1.5', className)}>
      <span className="sr-only">{`${CURRENCY_SYMBOL[currency]} ${formatAmount(value)}`}</span>
      <span aria-hidden="true" className={cn('font-semibold text-ink-2', symbolClassName)}>
        {CURRENCY_SYMBOL[currency]}
      </span>
      <span aria-hidden="true" ref={ref}>
        {formatAmount(value)}
      </span>
    </span>
  )
}
