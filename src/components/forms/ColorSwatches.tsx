import { Check } from 'lucide-react'
import { useId, type CSSProperties } from 'react'
import { DEFAULT_DOCUMENT_COLOR, DOCUMENT_COLORS, DOCUMENT_PALETTE, isDocumentColor } from '@/lib/documentColors'
import type { DocumentColor } from '@/types/domain'
import { cn } from '@/utils/cn'

export interface SwatchOption<T extends string> {
  value: T
  label: string
  /** Color de la muestra (contraste ≥ 4.5:1 con el check blanco) */
  color: string
  /** Muestra con aro de arcoíris (opción de color propio) */
  custom?: boolean
}

interface SwatchPickerProps<T extends string> {
  options: readonly SwatchOption<T>[]
  value: T
  onChange: (value: T) => void
  label: string
  hint?: string
  /** Columnas de la cuadrícula (por defecto, 6) */
  gridClassName?: string
  disabled?: boolean
}

/**
 * Selector de color. Radios nativos (teclado con flechas), cada uno con nombre
 * accesible; la selección se indica con check + anillo + texto.
 */
export function SwatchPicker<T extends string>({ options, value, onChange, label, hint, disabled, gridClassName = 'grid-cols-6' }: SwatchPickerProps<T>) {
  const id = useId()
  const current = options.find((o) => o.value === value) ?? options[0]
  return (
    <fieldset disabled={disabled} className="min-w-0 disabled:opacity-55">
      <legend className="text-[0.9375rem] font-semibold text-ink">{label}</legend>
      {hint && <p className="mt-1 text-[0.9375rem] text-ink-2">{hint}</p>}
      <div className={cn('mt-3 grid max-w-sm justify-items-center gap-1 sm:max-w-md', gridClassName)}>
        {options.map((o) => {
          const selected = o.value === current?.value
          return (
            <label key={o.value} className="relative flex size-12 cursor-pointer items-center justify-center rounded-full has-[:focus-visible]:shadow-[var(--focus-ring)] sm:size-14">
              <input
                type="radio"
                name={id}
                value={o.value}
                checked={selected}
                onChange={() => onChange(o.value)}
                className="peer sr-only"
                aria-label={o.label}
              />
              <span
                className={cn(
                  'flex size-10 items-center justify-center rounded-full sm:size-11 shadow-[inset_0_-3px_0_rgb(0_0_0/0.15),inset_0_2px_0_rgb(255_255_255/0.3)] transition-transform duration-150',
                  o.custom && 'swatch-custom',
                  selected ? 'scale-100 ring-[3px] ring-ink ring-offset-2 ring-offset-surface' : 'hover:scale-105',
                )}
                style={{ backgroundColor: o.color, '--swatch': o.color } as CSSProperties}
                aria-hidden="true"
              >
                {selected && <Check className="size-6 text-white" strokeWidth={3} />}
              </span>
            </label>
          )
        })}
      </div>
      <p className="mt-1 text-[0.9375rem] text-ink-2" aria-live="polite">
        Elegiste: <strong className="font-semibold text-ink">{current?.label}</strong>
      </p>
    </fieldset>
  )
}

const DOCUMENT_OPTIONS: SwatchOption<DocumentColor>[] = DOCUMENT_COLORS.map((c) => ({ value: c, label: DOCUMENT_PALETTE[c].label, color: DOCUMENT_PALETTE[c].main }))

interface ColorSwatchesProps {
  value: DocumentColor | undefined
  onChange: (color: DocumentColor) => void
  label?: string
  disabled?: boolean
}

/** Selector del color de las cotizaciones (documento y PDF). */
export function ColorSwatches({ value, onChange, label = 'Color de tus cotizaciones', disabled }: ColorSwatchesProps) {
  // El formulario puede dibujarse antes de cargar los datos (valor aún indefinido)
  const current: DocumentColor = isDocumentColor(value) ? value : DEFAULT_DOCUMENT_COLOR
  return <SwatchPicker options={DOCUMENT_OPTIONS} value={current} onChange={onChange} label={label} disabled={disabled} />
}
