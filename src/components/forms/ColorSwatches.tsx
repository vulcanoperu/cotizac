import { Check } from 'lucide-react'
import { useId } from 'react'
import { DEFAULT_DOCUMENT_COLOR, DOCUMENT_COLORS, DOCUMENT_PALETTE, isDocumentColor } from '@/lib/documentColors'
import type { DocumentColor } from '@/types/domain'
import { cn } from '@/utils/cn'

interface ColorSwatchesProps {
  value: DocumentColor | undefined
  onChange: (color: DocumentColor) => void
  label?: string
  disabled?: boolean
}

/**
 * Selector del color de las cotizaciones. Radios nativos (teclado con flechas),
 * cada uno con nombre accesible; la selección se indica con check + anillo + texto.
 */
export function ColorSwatches({ value, onChange, label = 'Color de tus cotizaciones', disabled }: ColorSwatchesProps) {
  const id = useId()
  // El formulario puede dibujarse antes de cargar los datos (valor aún indefinido)
  const current: DocumentColor = isDocumentColor(value) ? value : DEFAULT_DOCUMENT_COLOR
  return (
    <fieldset disabled={disabled} className="min-w-0 disabled:opacity-55">
      <legend className="text-[0.9375rem] font-semibold text-ink">{label}</legend>
      <div className="mt-3 grid max-w-sm grid-cols-6 justify-items-center gap-1 sm:max-w-md">
        {DOCUMENT_COLORS.map((c) => {
          const p = DOCUMENT_PALETTE[c]
          const selected = c === current
          return (
            <label key={c} className="relative flex size-12 cursor-pointer items-center justify-center rounded-full has-[:focus-visible]:shadow-[var(--focus-ring)] sm:size-14">
              <input
                type="radio"
                name={id}
                value={c}
                checked={selected}
                onChange={() => onChange(c)}
                className="peer sr-only"
                aria-label={p.label}
              />
              <span
                className={cn(
                  'flex size-10 items-center justify-center rounded-full sm:size-11 shadow-[inset_0_-3px_0_rgb(0_0_0/0.15),inset_0_2px_0_rgb(255_255_255/0.3)] transition-transform duration-150',
                  selected ? 'scale-100 ring-[3px] ring-ink ring-offset-2 ring-offset-surface' : 'hover:scale-105',
                )}
                style={{ backgroundColor: p.main }}
                aria-hidden="true"
              >
                {selected && <Check className="size-6 text-white" strokeWidth={3} />}
              </span>
            </label>
          )
        })}
      </div>
      <p className="mt-1 text-[0.9375rem] text-ink-2" aria-live="polite">
        Elegiste: <strong className="font-semibold text-ink">{DOCUMENT_PALETTE[current].label}</strong>
      </p>
    </fieldset>
  )
}
