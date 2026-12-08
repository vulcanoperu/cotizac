import { DecimalField } from '@/components/forms/DecimalField'
import { TextArea, TextField } from '@/components/forms/Field'
import { Segmented } from '@/components/forms/Segmented'
import { CURRENCY_SYMBOL } from '@/lib/currency/format'
import type { QuoteDraft } from '@/types/domain'

interface MetaFieldsProps {
  draft: QuoteDraft
  onMeta: (patch: Partial<Pick<QuoteDraft, 'issueDate' | 'validUntil' | 'terms' | 'paymentMethod' | 'notes'>>) => void
  onGlobalDiscount: (type: QuoteDraft['globalDiscountType'], value: string) => void
  showDiscount?: boolean
}

/** Fechas, condiciones, forma de pago, observaciones y descuento general. */
export function MetaFields({ draft, onMeta, onGlobalDiscount, showDiscount = true }: MetaFieldsProps) {
  const validityError = draft.validUntil < draft.issueDate ? 'La fecha de vencimiento debe ser posterior a la emisión.' : undefined
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <TextField label="Fecha de emisión" type="date" value={draft.issueDate} onChange={(e) => onMeta({ issueDate: e.target.value })} />
        <TextField label="Válida hasta" type="date" value={draft.validUntil} min={draft.issueDate} error={validityError} onChange={(e) => onMeta({ validUntil: e.target.value })} />
      </div>
      {showDiscount && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
          <Segmented
            label="Descuento general"
            value={draft.globalDiscountType}
            onChange={(t) => onGlobalDiscount(t, draft.globalDiscountValue)}
            options={[
              { value: 'percent', label: 'Porcentaje' },
              { value: 'amount', label: 'Monto' },
            ]}
          />
          <DecimalField
            label="Valor del descuento general"
            hideLabel
            size="md"
            value={draft.globalDiscountValue}
            prefix={draft.globalDiscountType === 'amount' ? CURRENCY_SYMBOL[draft.currency] : undefined}
            suffix={draft.globalDiscountType === 'percent' ? '%' : undefined}
            onChange={(v) => onGlobalDiscount(draft.globalDiscountType, v)}
          />
        </div>
      )}
      <TextArea label="Forma de pago" optional rows={2} value={draft.paymentMethod} onChange={(e) => onMeta({ paymentMethod: e.target.value })} />
      <TextArea label="Condiciones comerciales" optional rows={3} value={draft.terms} onChange={(e) => onMeta({ terms: e.target.value })} />
      <TextArea label="Observaciones" optional rows={2} placeholder="Ej.: incluye instalación" value={draft.notes} onChange={(e) => onMeta({ notes: e.target.value })} />
    </div>
  )
}
