import { m } from 'motion/react'
import { Package, PencilLine, Plus, Wrench } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { SearchField } from '@/components/forms/SearchField'
import { pressTap } from '@/components/motion/tokens'
import { Button, ButtonLink } from '@/components/ui/Button'
import { ListSkeleton } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/feedback/States'
import { useProductList } from '@/features/products/hooks'
import { formatMoney } from '@/lib/currency/format'
import { PRODUCT_PICKER_PAGE_SIZE } from '../hooks'
import type { Currency, Product } from '@/types/domain'
import { cn } from '@/utils/cn'

interface ProductPickerProps {
  onAdd: (p: Product) => void
  onAddCustom: () => void
  draftCurrency: Currency
  addedIds: Set<string>
}

/** Buscador de catálogo con botón “Agregar” de un toque. */
export function ProductPicker({ onAdd, onAddCustom, draftCurrency, addedIds }: ProductPickerProps) {
  const location = useLocation()
  const [search, setSearch] = useState('')
  const [pageSize, setPageSize] = useState(PRODUCT_PICKER_PAGE_SIZE)
  const { data, isLoading, isError, error, refetch, isFetching } = useProductList({ search, page: 1, pageSize })
  const rows = data?.rows ?? []

  return (
    <div className="flex flex-col gap-4">
      <SearchField label="Buscar producto o servicio" placeholder="Busca en tu catálogo" value={search} onChange={setSearch} />
      {isLoading ? (
        <ListSkeleton rows={3} label="Cargando productos" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : rows.length === 0 ? (
        <div className="rounded-[20px] border border-dashed border-line-strong p-5 text-center">
          <p className="font-semibold text-ink">{search ? `No encontramos “${search}” en tu catálogo` : 'Tu catálogo está vacío'}</p>
          <p className="mt-1 text-ink-2">Puedes agregar un ítem personalizado solo para esta cotización.</p>
        </div>
      ) : (
        <ul className={cn('flex flex-col gap-2', isFetching && 'opacity-70')} aria-label="Catálogo">
          {rows.map((p) => {
            const Icon = p.kind === 'service' ? Wrench : Package
            const added = addedIds.has(p.id)
            return (
              <li key={p.id} className="flex items-center gap-3 rounded-[18px] border border-line bg-surface p-3 pl-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-surface-2 text-ink-2">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{p.name}</span>
                  <span className="tabular block text-[0.9375rem] text-ink-2">
                    {formatMoney(p.unitPrice, p.currency)} / {p.unit.toLowerCase()}
                    {p.currency !== draftCurrency && <span className="ml-1 font-semibold text-warning">· en {p.currency === 'USD' ? 'dólares' : 'soles'}</span>}
                  </span>
                </span>
                <m.button
                  type="button"
                  whileTap={pressTap}
                  onClick={() => onAdd(p)}
                  data-sound="add"
                  className={cn(
                    'flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-3.5 font-semibold transition-colors',
                    added ? 'bg-success-soft text-success-ink' : 'bg-primary-soft text-primary-ink hover:bg-primary hover:text-on-primary',
                  )}
                  aria-label={added ? `Sumar uno más de ${p.name}` : `Agregar ${p.name}`}
                >
                  <Plus className="size-5" aria-hidden="true" />
                  {added ? 'Uno más' : 'Agregar'}
                </m.button>
              </li>
            )
          })}
        </ul>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {data && data.total > rows.length && (
          <Button variant="ghost" size="md" onClick={() => setPageSize((s) => s + 5)}>
            Ver más productos ({data.total - rows.length})
          </Button>
        )}
        <Button variant="secondary" size="md" data-sound="add" onClick={onAddCustom} icon={<PencilLine className="size-5 text-primary" aria-hidden="true" />}>
          Ítem personalizado
        </Button>
        <ButtonLink to={`/productos/nuevo?volver=${encodeURIComponent(location.pathname)}`} variant="ghost" size="md" className="whitespace-normal sm:ml-auto">
          Nuevo producto en el catálogo
        </ButtonLink>
      </div>
    </div>
  )
}
