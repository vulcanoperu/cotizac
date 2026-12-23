import { Plus, ShoppingBag } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { LineResult } from '@/lib/currency/money'
import { Button } from '@/components/ui/Button'
import { toast } from '@/stores/toasts'
import type { Product, QuoteDraft } from '@/types/domain'
import { useDraft } from '../draftStore'
import { LinesEditor } from './LinesEditor'
import { ProductPicker } from './ProductPicker'

interface ItemsSectionProps {
  draft: QuoteDraft
  results: LineResult[]
  lineErrors: Record<string, string>
  itemsError?: string
}

/** Catálogo + ítems agregados. Compartido por el asistente y la cotización rápida. */
export function ItemsSection({ draft, results, lineErrors, itemsError }: ItemsSectionProps) {
  const { addProduct, addCustomLine, updateLine, removeLine } = useDraft()
  const [focusKey, setFocusKey] = useState<string | null>(null)
  const addedIds = useMemo(() => new Set(draft.lines.map((l) => l.productId).filter((x): x is string => Boolean(x))), [draft.lines])

  const onAdd = (p: Product) => {
    const r = addProduct(p)
    setFocusKey(null)
    if (p.currency !== draft.currency) {
      toast.info('Revisa el precio', `${p.name} tiene precio en ${p.currency === 'USD' ? 'dólares' : 'soles'} y tu cotización está en ${draft.currency === 'USD' ? 'dólares' : 'soles'}.`)
    } else if (r === 'incremented') {
      toast.info('Sumamos uno más', p.name)
    }
  }

  // Cotización en blanco: sin catálogo, solo ítems escritos a mano.
  const blank = Boolean(draft.manualClient)

  return (
    <div className="flex flex-col gap-6">
      {!blank && (
        <section aria-labelledby="catalog-title" className="rounded-card border border-line/70 bg-surface p-4 shadow-soft sm:p-6">
          <h2 id="catalog-title" className="mb-4 text-lg font-bold text-ink">
            Agrega desde tu catálogo
          </h2>
          <ProductPicker draftCurrency={draft.currency} addedIds={addedIds} onAdd={onAdd} onAddCustom={() => setFocusKey(addCustomLine())} />
        </section>
      )}

      <section aria-labelledby="lines-title">
        <h2 id="lines-title" className="mb-3 flex items-center gap-2 text-lg font-bold text-ink">
          Tu cotización
          <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-sm text-primary">
            {draft.lines.length} {draft.lines.length === 1 ? 'ítem' : 'ítems'}
          </span>
        </h2>
        {draft.lines.length === 0 ? (
          <div className={`flex flex-col items-center rounded-card border border-dashed p-8 text-center ${itemsError ? 'border-danger bg-danger-soft/40' : 'border-line-strong'}`}>
            <ShoppingBag className="size-10 text-ink-3" aria-hidden="true" />
            <p className="mt-3 font-semibold text-ink">Aún no agregaste nada</p>
            <p className="mt-1 text-ink-2">{blank ? 'Toca “Agregar otro ítem” y escribe qué vendes y a qué precio.' : 'Toca “Agregar” en un producto de tu catálogo o crea un ítem personalizado.'}</p>
            {itemsError && (
              <p role="alert" className="mt-2 font-semibold text-danger">
                {itemsError}
              </p>
            )}
          </div>
        ) : (
          <LinesEditor lines={draft.lines} results={results} currency={draft.currency} errors={lineErrors} focusKey={focusKey} onChange={updateLine} onRemove={removeLine} />
        )}
        {blank && (
          <Button variant="secondary" size="md" data-sound="add" onClick={() => setFocusKey(addCustomLine())} icon={<Plus className="size-5 text-primary" aria-hidden="true" />} className="mt-4 w-full sm:w-auto">
            Agregar otro ítem
          </Button>
        )}
      </section>
    </div>
  )
}
