import { AnimatedMoney } from '@/components/ui/AnimatedMoney'
import { formatMoney } from '@/lib/currency/format'
import { isZeroMoney, type TotalsResult } from '@/lib/currency/money'
import type { Currency, TaxMode } from '@/types/domain'
import { cn } from '@/utils/cn'

interface TotalsSummaryProps {
  totals: Pick<TotalsResult, 'itemsTotal' | 'globalDiscount' | 'subtotal' | 'tax' | 'total'>
  currency: Currency
  taxMode: TaxMode
  taxRate: string
  className?: string
  large?: boolean
}

/** Desglose de importes. El total usa el contador monetario animado. */
export function TotalsSummary({ totals, currency, taxMode, taxRate, className, large }: TotalsSummaryProps) {
  const row = 'flex items-baseline justify-between gap-4 text-ink-2'
  return (
    <dl className={cn('flex flex-col gap-2.5', className)}>
      {!isZeroMoney(totals.globalDiscount) && (
        <>
          <div className={row}>
            <dt>Suma de ítems</dt>
            <dd className="tabular font-semibold text-ink">{formatMoney(totals.itemsTotal, currency)}</dd>
          </div>
          <div className={row}>
            <dt>Descuento general</dt>
            <dd className="tabular font-semibold text-success">− {formatMoney(totals.globalDiscount, currency)}</dd>
          </div>
        </>
      )}
      {taxMode !== 'none' && (
        <>
          <div className={row}>
            <dt>Subtotal {taxMode === 'included' ? '(sin IGV)' : ''}</dt>
            <dd className="tabular font-semibold text-ink">{formatMoney(totals.subtotal, currency)}</dd>
          </div>
          <div className={row}>
            <dt>IGV ({taxRate}%)</dt>
            <dd className="tabular font-semibold text-ink">{formatMoney(totals.tax, currency)}</dd>
          </div>
        </>
      )}
      <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-line pt-3">
        <dt className="text-lg font-bold text-ink">Total</dt>
        <dd>
          <AnimatedMoney value={totals.total} currency={currency} className={cn('font-extrabold text-ink', large ? 'text-money' : 'text-2xl')} symbolClassName={large ? 'text-xl' : 'text-lg'} />
        </dd>
      </div>
    </dl>
  )
}
