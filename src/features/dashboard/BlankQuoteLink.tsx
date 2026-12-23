import { m } from 'motion/react'
import { cardEnter } from '@/components/motion/tokens'

/** Opción secundaria del inicio: cotizar escribiendo todo a mano, sin registrar nada antes. */
export function BlankQuoteLink({ onStart, className }: { onStart: () => void; className?: string }) {
  return (
    <m.p variants={cardEnter} className={className}>
      <span className="text-ink-2">¿Prefieres escribir todo a mano? </span>
      <button
        type="button"
        onClick={onStart}
        className="inline-flex min-h-11 items-center rounded-md font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Haz una cotización en blanco
      </button>
    </m.p>
  )
}
