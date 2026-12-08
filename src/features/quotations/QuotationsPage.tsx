import { AnimatePresence } from 'motion/react'
import { Archive, FilePlus2 } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { SelectField } from '@/components/forms/Field'
import { SearchField } from '@/components/forms/SearchField'
import { Segmented } from '@/components/forms/Segmented'
import { QuotesArt, SearchEmptyArt } from '@/components/illustrations/Illustrations'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Button } from '@/components/ui/Button'
import { Pagination } from '@/components/ui/Pagination'
import { ListSkeleton } from '@/components/ui/Skeleton'
import { STATUS_META } from '@/components/ui/status-meta'
import { EmptyState, ErrorState } from '@/components/feedback/States'
import { formatMoney } from '@/lib/currency/format'
import { isZeroMoney } from '@/lib/currency/money'
import { PERIOD_LABEL, type PeriodKey } from '@/lib/dates'
import type { QuotationStatus } from '@/types/domain'
import { QuotationListItem } from './components/QuotationListItem'
import { quotationsPageParams, useQuotationList } from './hooks'
import { useStartQuotation } from './useStartQuotation'

const STATUSES: QuotationStatus[] = ['draft', 'issued', 'sent', 'accepted', 'rejected', 'expired']
/** Los borradores nunca se archivan (se eliminan). */
const ARCHIVED_STATUSES = STATUSES.filter((s) => s !== 'draft')
const PERIODS: PeriodKey[] = ['this-month', 'last-month', 'this-year', 'last-year']

export default function QuotationsPage() {
  const [params, setParams] = useSearchParams()
  const listParams = quotationsPageParams(params)
  const { search, status, period, archived } = listParams
  const { data, isLoading, isError, error, refetch, isFetching } = useQuotationList(listParams)
  const start = useStartQuotation()

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '' || v === 'all') next.delete(k)
      else next.set(k, v)
    }
    setParams(next, { replace: true })
  }

  const filtered = Boolean(search) || status !== 'all' || period !== 'all'
  const isEmpty = data && data.total === 0 && !filtered && !archived
  // Sin cotizaciones en la lista: ¿todas están archivadas? (para no mostrar "tu primera cotización")
  const archivedProbe = useQuotationList({ archived: true, pageSize: 1 }, Boolean(isEmpty))
  const archivedCount = isEmpty ? (archivedProbe.data?.total ?? 0) : 0
  const totals = data?.totals

  return (
    <>
      <PageHeader
        title="Mis cotizaciones"
        description={
          data ? (
            <span aria-live="polite">
              {data.total === 1 ? '1 cotización' : `${data.total} cotizaciones`}
              {archived && (data.total === 1 ? ' archivada' : ' archivadas')}
              {totals && (!isZeroMoney(totals.PEN) || !isZeroMoney(totals.USD)) && (
                <>
                  {' · '}
                  <span className="tabular font-semibold text-ink">
                    {[!isZeroMoney(totals.PEN) && formatMoney(totals.PEN, 'PEN'), !isZeroMoney(totals.USD) && formatMoney(totals.USD, 'USD')].filter(Boolean).join(' + ')}
                  </span>{' '}
                  emitidos
                </>
              )}
            </span>
          ) : (
            ' '
          )
        }
        action={
          <Button onClick={() => void start()} icon={<FilePlus2 className="size-5" aria-hidden="true" />} block className="sm:w-auto">
            Nueva cotización
          </Button>
        }
      />

      {!isEmpty && (
        <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_12rem_12rem_16rem]">
          <SearchField label="Buscar cotizaciones" placeholder="Busca por cliente o número" value={search} onChange={(v) => update({ q: v, p: null })} />
          <SelectField label="Estado" hideLabel value={status} onChange={(e) => update({ estado: e.target.value, p: null })}>
            <option value="all">Todos los estados</option>
            {(archived ? ARCHIVED_STATUSES : STATUSES).map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </SelectField>
          <SelectField label="Período" hideLabel value={period} onChange={(e) => update({ periodo: e.target.value, p: null })}>
            <option value="all">Todas las fechas</option>
            {PERIODS.map((p) => (
              <option key={p} value={p}>
                {PERIOD_LABEL[p]}
              </option>
            ))}
          </SelectField>
          <Segmented
            label="Mostrar"
            hideLabel
            value={archived ? 'archived' : 'active'}
            onChange={(v) => update({ ver: v === 'archived' ? 'archivadas' : null, estado: v === 'archived' && status === 'draft' ? null : status, p: null })}
            options={[
              { value: 'active', label: 'Activas' },
              { value: 'archived', label: 'Archivadas' },
            ]}
          />
        </div>
      )}

      {isLoading || (isEmpty && archivedProbe.isPending) ? (
        <ListSkeleton label="Cargando cotizaciones" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isEmpty && archivedCount > 0 ? (
        <EmptyState
          art={<QuotesArt />}
          title="No tienes cotizaciones en tu lista"
          description={archivedCount === 1 ? 'Tienes 1 cotización archivada.' : `Tienes ${archivedCount} cotizaciones archivadas.`}
          action={
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button onClick={() => void start()} icon={<FilePlus2 className="size-5" aria-hidden="true" />}>
                Nueva cotización
              </Button>
              <Button variant="secondary" onClick={() => update({ ver: 'archivadas', p: null })} icon={<Archive className="size-5 text-primary" aria-hidden="true" />}>
                Ver archivadas
              </Button>
            </div>
          }
        />
      ) : isEmpty ? (
        <EmptyState
          art={<QuotesArt />}
          title="Tu primera cotización está a solo unos pasos"
          description="Elige un cliente, agrega tus productos y comparte un PDF profesional."
          action={
            <Button onClick={() => void start()} icon={<FilePlus2 className="size-5" aria-hidden="true" />}>
              Crear mi primera cotización
            </Button>
          }
        />
      ) : data && data.rows.length === 0 ? (
        archived && !filtered ? (
          <EmptyState art={<SearchEmptyArt />} title="No hay cotizaciones archivadas" description="Las cotizaciones que archives aparecerán aquí. Se archivan las que ya enviaste y no quieres ver en tu lista." />
        ) : (
          <EmptyState
            art={<SearchEmptyArt />}
            title="No encontramos cotizaciones"
            description="Prueba con otro nombre, número o cambia los filtros."
            action={
              <Button variant="secondary" onClick={() => setParams(new URLSearchParams(archived ? { ver: 'archivadas' } : {}), { replace: true })}>
                Quitar filtros
              </Button>
            }
          />
        )
      ) : (
        <>
          <ul className={`flex flex-col gap-2.5 transition-opacity ${isFetching ? 'opacity-70' : ''}`} aria-label="Lista de cotizaciones">
            <AnimatePresence initial={false}>{data?.rows.map((q) => <QuotationListItem key={q.id} q={q} />)}</AnimatePresence>
          </ul>
          {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} label="cotizaciones" onPage={(p) => update({ p: String(p) })} />}
        </>
      )}
    </>
  )
}
