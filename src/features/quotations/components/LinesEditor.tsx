import { AnimatePresence, m } from 'motion/react'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { DecimalField } from '@/components/forms/DecimalField'
import { controlClass, TextField } from '@/components/forms/Field'
import { Segmented } from '@/components/forms/Segmented'
import { listItem, pressTap } from '@/components/motion/tokens'
import { AnimatedMoney } from '@/components/ui/AnimatedMoney'
import { Disclosure } from '@/components/ui/Disclosure'
import { CURRENCY_SYMBOL, formatMoney } from '@/lib/currency/format'
import { QUANTITY_DECIMALS, sanitizeDecimalInput, toDecimal, type LineResult } from '@/lib/currency/money'
import type { Currency, QuoteLineInput } from '@/types/domain'
import { cn } from '@/utils/cn'

interface LinesEditorProps {
  lines: QuoteLineInput[]
  results: LineResult[]
  currency: Currency
  errors: Record<string, string>
  focusKey?: string | null
  onChange: (key: string, patch: Partial<QuoteLineInput>) => void
  onRemove: (key: string) => void
}

function QuantityStepper({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const id = useId()
  const dec = () => {
    const next = toDecimal(value).minus(1)
    onChange(next.lessThan(1) ? '1' : next.toString())
  }
  const inc = () => onChange(toDecimal(value).plus(1).toString())
  const btn = 'flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-surface-2 text-ink hover:bg-primary-soft hover:text-primary disabled:opacity-40'
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[0.9375rem] font-semibold text-ink">
        Cantidad
      </label>
      <div className="flex items-center gap-1.5">
        <m.button type="button" whileTap={pressTap} className={btn} onClick={dec} disabled={toDecimal(value).lessThanOrEqualTo(1)} aria-label={`Restar uno a ${label}`}>
          <Minus className="size-5" aria-hidden="true" />
        </m.button>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(sanitizeDecimalInput(e.target.value, QUANTITY_DECIMALS))}
          onFocus={(e) => e.currentTarget.select()}
          className={cn(controlClass, 'tabular h-12 max-w-20 border-line-strong px-2 text-center font-bold')}
        />
        <m.button type="button" whileTap={pressTap} className={btn} onClick={inc} aria-label={`Sumar uno a ${label}`}>
          <Plus className="size-5" aria-hidden="true" />
        </m.button>
      </div>
    </div>
  )
}

function LineCard({
  line,
  result,
  index,
  currency,
  error,
  autoFocus,
  onChange,
  onRemove,
}: {
  line: QuoteLineInput
  result: LineResult | undefined
  index: number
  currency: Currency
  error?: string
  autoFocus: boolean
  onChange: (patch: Partial<QuoteLineInput>) => void
  onRemove: () => void
}) {
  const nameRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (autoFocus) nameRef.current?.focus()
  }, [autoFocus])
  const label = line.name || `ítem ${index + 1}`
  const hasDiscount = result && !toDecimal(result.discount).isZero()

  return (
    <m.li
      variants={listItem}
      initial="initial"
      animate="animate"
      exit="exit"
      layout="position"
      className={cn('rounded-[22px] border bg-surface p-4 shadow-hair sm:p-5', error ? 'border-danger' : 'border-line')}
    >
      <div className="flex items-start gap-3">
        <span className="mt-3 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary" aria-hidden="true">
          {index + 1}
        </span>
        <TextField
          ref={nameRef}
          containerClassName="flex-1 min-w-0"
          label={`Descripción del ítem ${index + 1}`}
          hideLabel
          placeholder="¿Qué estás cotizando?"
          value={line.name}
          error={error}
          onChange={(e) => onChange({ name: e.target.value })}
          className="font-semibold"
        />
        <m.button
          type="button"
          whileTap={pressTap}
          onClick={onRemove}
          data-sound="trash"
          className="flex size-12 shrink-0 items-center justify-center rounded-[14px] text-ink-2 hover:bg-danger-soft hover:text-danger"
          aria-label={`Quitar ${label}`}
        >
          <Trash2 className="size-5" aria-hidden="true" />
        </m.button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[auto_1fr_auto] sm:items-end">
        <QuantityStepper value={line.quantity} onChange={(quantity) => onChange({ quantity })} label={label} />
        <DecimalField
          label={`Precio por ${line.unit.toLowerCase() || 'unidad'}`}
          size="md"
          prefix={CURRENCY_SYMBOL[currency]}
          maxDecimals={4}
          value={line.unitPrice}
          onChange={(unitPrice) => onChange({ unitPrice })}
        />
        <div className="flex items-baseline justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-3 sm:block sm:min-w-40 sm:text-right">
          <span className="text-[0.9375rem] font-semibold text-ink-2 sm:block">Importe</span>
          <AnimatedMoney value={result?.total ?? '0.00'} currency={currency} className="text-xl font-extrabold text-ink" symbolClassName="text-base" />
          {hasDiscount && <span className="block text-sm font-semibold text-success">Ahorro {formatMoney(result.discount, currency)}</span>}
        </div>
      </div>

      <Disclosure className="mt-4 border-dashed" label="Más opciones" description="Detalle, unidad y descuento">
        <TextField label="Detalle adicional" optional placeholder="Ej.: medidas, material, color" value={line.description} onChange={(e) => onChange({ description: e.target.value })} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="Unidad" value={line.unit} maxLength={20} onChange={(e) => onChange({ unit: e.target.value })} />
          <div className="flex flex-col gap-3">
            <Segmented
              label="Tipo de descuento"
              value={line.discountType}
              onChange={(discountType) => onChange({ discountType })}
              options={[
                { value: 'percent', label: 'Porcentaje' },
                { value: 'amount', label: 'Monto' },
              ]}
            />
            <DecimalField
              label="Descuento"
              hideLabel
              size="md"
              prefix={line.discountType === 'amount' ? CURRENCY_SYMBOL[currency] : undefined}
              suffix={line.discountType === 'percent' ? '%' : undefined}
              value={line.discountValue}
              onChange={(discountValue) => onChange({ discountValue })}
            />
          </div>
        </div>
      </Disclosure>
    </m.li>
  )
}

/** Lista editable de ítems con animaciones de entrada/salida. */
export function LinesEditor({ lines, results, currency, errors, focusKey, onChange, onRemove }: LinesEditorProps) {
  return (
    <ul className="flex flex-col gap-3" aria-label="Ítems de la cotización">
      <AnimatePresence initial={false}>
        {lines.map((line, i) => (
          <LineCard
            key={line.key}
            line={line}
            result={results[i]}
            index={i}
            currency={currency}
            error={errors[line.key]}
            autoFocus={focusKey === line.key}
            onChange={(patch) => onChange(line.key, patch)}
            onRemove={() => onRemove(line.key)}
          />
        ))}
      </AnimatePresence>
    </ul>
  )
}
