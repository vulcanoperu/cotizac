import { AnimatePresence, m } from 'motion/react'
import { ChevronRight, FolderTree, Package, PackagePlus, Wrench } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { Segmented } from '@/components/forms/Segmented'
import { SearchField } from '@/components/forms/SearchField'
import { BoxArt, SearchEmptyArt } from '@/components/illustrations/Illustrations'
import { listItem } from '@/components/motion/tokens'
import { PageHeader } from '@/components/navigation/PageHeader'
import { ButtonLink } from '@/components/ui/Button'
import { Pagination } from '@/components/ui/Pagination'
import { ListSkeleton } from '@/components/ui/Skeleton'
import { EmptyState, ErrorState } from '@/components/feedback/States'
import { formatMoney } from '@/lib/currency/format'
import type { Product } from '@/types/domain'
import { CategorySelect } from './CategorySelect'
import { categoryFilterIds } from './categoryTree'
import { productsPageParams, useProductCategories, useProductList } from './hooks'

function ProductItem({ p }: { p: Product }) {
  const Icon = p.kind === 'service' ? Wrench : Package
  return (
    <m.li variants={listItem} initial="initial" animate="animate" exit="exit" layout="position">
      <Link
        to={`/productos/${p.id}/editar`}
        className="group grid grid-cols-[auto_1fr_auto_auto] items-center gap-4 rounded-[20px] border border-line/80 bg-surface p-4 shadow-hair transition-[box-shadow,border-color] hover:border-line-strong hover:shadow-soft md:grid-cols-[auto_2fr_1fr_auto_auto]"
      >
        <span className={p.kind === 'service' ? 'flex size-12 items-center justify-center rounded-2xl bg-info-soft text-info' : 'flex size-12 items-center justify-center rounded-2xl bg-accent-soft text-[#9a5a12]'}>
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[1.0625rem] font-bold text-ink">{p.name}</span>
          <span className="block truncate text-[0.9375rem] text-ink-2">
            {p.kind === 'service' ? 'Servicio' : 'Producto'}
            {p.code && ` · ${p.code}`}
            <span className="md:hidden">{p.category && ` · ${p.category}`}</span>
          </span>
        </span>
        <span className="hidden truncate text-ink-2 md:block">{p.category || '—'}</span>
        <span className="text-right">
          <span className="tabular block text-lg font-extrabold text-ink">{formatMoney(p.unitPrice, p.currency)}</span>
          <span className="block text-sm text-ink-2">por {p.unit.toLowerCase()}</span>
        </span>
        <ChevronRight className="size-5 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    </m.li>
  )
}

export default function ProductsPage() {
  const [params, setParams] = useSearchParams()
  const base = productsPageParams(params)
  const { search, kind, archived } = base
  const { data: categories } = useProductCategories()
  const tree = categories ?? []
  // Si la categoría del enlace ya no existe, se muestran todas.
  const category = tree.some((c) => c.id === params.get('cat') || c.children.some((s) => s.id === params.get('cat'))) ? (params.get('cat') ?? '') : ''
  const categoryIds = categoryFilterIds(tree, category)
  const { data, isLoading, isError, error, refetch, isFetching } = useProductList({ ...base, categoryIds })

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '' || v === 'all') next.delete(k)
      else next.set(k, v)
    }
    setParams(next, { replace: true })
  }

  const isEmptyCatalog = data && data.total === 0 && !search && kind === 'all' && !archived && !category

  return (
    <>
      <PageHeader
        title="Mis productos"
        description={data ? <span aria-live="polite">{data.total === 1 ? '1 ítem' : `${data.total} ítems`}{archived ? ' archivados' : ' en tu catálogo'}</span> : ' '}
        action={
          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <ButtonLink to="/productos/categorias" variant="secondary" icon={<FolderTree className="size-5" aria-hidden="true" />} block className="sm:w-auto">
              Categorías
            </ButtonLink>
            <ButtonLink to="/productos/nuevo" icon={<PackagePlus className="size-5" aria-hidden="true" />} block className="sm:w-auto">
              Agregar producto
            </ButtonLink>
          </div>
        }
      />

      {!isEmptyCatalog && (
        <div className="mb-5 flex flex-col gap-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchField className="flex-1" label="Buscar productos" placeholder="Busca por nombre, código o categoría" value={search} onChange={(v) => update({ q: v, p: null })} />
            {tree.length > 0 && (
              <CategorySelect
                label="Filtrar por categoría"
                hideLabel
                className="sm:w-64"
                tree={tree}
                value={category}
                onChange={(v) => update({ cat: v || null, p: null })}
                emptyLabel="Todas las categorías"
              />
            )}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Segmented
              label="Tipo"
              hideLabel
              className="sm:w-80"
              value={kind}
              onChange={(v) => update({ tipo: v, p: null })}
              options={[
                { value: 'all', label: 'Todos' },
                { value: 'product', label: 'Productos' },
                { value: 'service', label: 'Servicios' },
              ]}
            />
            <Segmented
              label="Mostrar"
              hideLabel
              className="sm:w-64"
              value={archived ? 'archived' : 'active'}
              onChange={(v) => update({ ver: v === 'archived' ? 'archivados' : null, p: null })}
              options={[
                { value: 'active', label: 'Activos' },
                { value: 'archived', label: 'Archivados' },
              ]}
            />
          </div>
        </div>
      )}

      {isLoading ? (
        <ListSkeleton label="Cargando productos" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isEmptyCatalog ? (
        <EmptyState
          art={<BoxArt />}
          title="Tu catálogo está esperando"
          description="Agrega tu primer producto o servicio con su precio y úsalo en todas tus cotizaciones."
          action={
            <ButtonLink to="/productos/nuevo" icon={<PackagePlus className="size-5" aria-hidden="true" />}>
              Agregar mi primer producto
            </ButtonLink>
          }
        />
      ) : data && data.rows.length === 0 ? (
        <EmptyState
          art={<SearchEmptyArt />}
          title={search ? 'No encontramos coincidencias' : category ? 'No hay ítems en esta categoría' : 'No hay ítems aquí'}
          description={search ? `Revisa cómo escribiste “${search}” o prueba con el código.` : category ? 'Asigna esta categoría desde la ficha de cada producto, o elige otra.' : 'Cambia el filtro para ver otros ítems.'}
        />
      ) : (
        <>
          <ul className={`flex flex-col gap-2.5 transition-opacity ${isFetching ? 'opacity-70' : ''}`} aria-label="Catálogo de productos y servicios">
            <AnimatePresence initial={false}>{data?.rows.map((p) => <ProductItem key={p.id} p={p} />)}</AnimatePresence>
          </ul>
          {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} label="ítems" onPage={(p) => update({ p: String(p) })} />}
        </>
      )}
    </>
  )
}
