import { DecimalField } from '@/components/forms/DecimalField'
import { Segmented } from '@/components/forms/Segmented'
import { Disclosure } from '@/components/ui/Disclosure'
import type { Currency, TaxMode } from '@/types/domain'

const TAX_HINT: Record<TaxMode, string> = {
  excluded: 'Tus precios no incluyen IGV. Lo sumamos al final.',
  included: 'Tus precios ya incluyen IGV. Lo mostramos separado en el documento.',
  none: 'La cotización no mostrará IGV.',
}

interface TaxCurrencyFieldsProps {
  currency: Currency
  taxMode: TaxMode
  taxRate: string
  onCurrency: (c: Currency) => void
  onTaxMode: (m: TaxMode) => void
  onTaxRate: (r: string) => void
}

export function TaxCurrencyFields({ currency, taxMode, taxRate, onCurrency, onTaxMode, onTaxRate }: TaxCurrencyFieldsProps) {
  return (
    <div className="flex flex-col gap-5">
      <Segmented
        label="Moneda"
        value={currency}
        onChange={onCurrency}
        options={[
          { value: 'PEN', label: 'Soles (S/)' },
          { value: 'USD', label: 'Dólares (US$)' },
        ]}
      />
      <Segmented
        label="IGV"
        value={taxMode}
        onChange={onTaxMode}
        hint={TAX_HINT[taxMode]}
        options={[
          { value: 'excluded', label: 'Sumar IGV' },
          { value: 'included', label: 'Incluido' },
          { value: 'none', label: 'Sin IGV' },
        ]}
      />
      {taxMode !== 'none' && (
        <Disclosure label={`Tasa de IGV: ${taxRate || '0'}%`} description="Cámbiala solo si tu caso es especial">
          <DecimalField label="Tasa de IGV" suffix="%" size="md" value={taxRate} onChange={onTaxRate} hint="En Perú la tasa general es 18%." />
        </Disclosure>
      )}
    </div>
  )
}
