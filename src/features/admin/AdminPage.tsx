import { AnimatePresence, m } from 'motion/react'
import { CalendarClock, ChevronRight, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { SearchField } from '@/components/forms/SearchField'
import { Segmented } from '@/components/forms/Segmented'
import { SearchEmptyArt } from '@/components/illustrations/Illustrations'
import { listItem } from '@/components/motion/tokens'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Card } from '@/components/ui/Card'
import { Pagination } from '@/components/ui/Pagination'
import { ListSkeleton, Skeleton } from '@/components/ui/Skeleton'
import { EmptyState, ErrorState } from '@/components/feedback/States'
import { formatMoney } from '@/lib/currency/format'
import type { AccountStatus, AdminAccount } from '@/types/domain'
import { AccountStatusBadge } from './AccountStatusBadge'
import { NotAdmin } from './NotAdmin'
import { adminPageParams, useAdminAccounts, useAdminStats, useIsAdmin } from './hooks'
import { accountName, periodText } from './labels'

const FILTERS: { value: AccountStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'trial', label: 'En prueba' },
  { value: 'active', label: 'Pagadas' },
  { value: 'expired', label: 'Vencidas' },
  { value: 'suspended', label: 'Suspendidas' },
]

function AccountItem({ a, now }: { a: AdminAccount; now: number }) {
  const name = accountName(a)
  return (
    <m.li variants={listItem} initial="initial" animate="animate" exit="exit">
      <Link
        to={`/admin/cuentas/${a.companyId}`}
        className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-[20px] border border-line/80 bg-surface p-4 shadow-hair transition-[box-shadow,border-color] hover:border-line-strong hover:shadow-soft md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto_auto]"
      >
        <span className="min-w-0">
          <span className="block truncate text-[1.0625rem] font-bold text-ink">{name}</span>
          <span className="block truncate text-[0.9375rem] text-ink-2">{a.ownerEmail}</span>
        </span>
        <ChevronRight className="size-5 text-ink-3 transition-transform group-hover:translate-x-0.5 md:order-last" aria-hidden="true" />
        <span className="col-span-2 flex flex-wrap items-center gap-2 md:col-span-1">
          <AccountStatusBadge status={a.status} />
          <span className="rounded-chip bg-surface-2 px-3 py-1 text-sm font-semibold text-ink-2">Plan {a.planName}</span>
        </span>
        <span className="col-span-2 flex items-center gap-1.5 text-[0.9375rem] text-ink-2 md:col-span-1">
          <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
          {a.status === 'suspended' ? 'Suspendida' : periodText(a.periodEnd, now)}
        </span>
      </Link>
    </m.li>
  )
}

function Stat({ label, value, hint }: { label: string; value: string | number | undefined; hint?: string }) {
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-[0.9375rem] font-semibold text-ink-2">{label}</p>
      {value === undefined ? <Skeleton className="mt-2 h-7 w-16" /> : <p className="tabular mt-1 text-2xl font-extrabold text-ink">{value}</p>}
      {hint && <p className="mt-0.5 text-sm text-ink-2">{hint}</p>}
    </Card>
  )
}

export default function AdminPage() {
  const isAdmin = useIsAdmin()
  const [params, setParams] = useSearchParams()
  const listParams = adminPageParams(params)
  const { search, status } = listParams
  const stats = useAdminStats(isAdmin === true)
  const { data, isLoading, isError, error, refetch, isFetching } = useAdminAccounts(listParams, isAdmin === true)
  const [now] = useState(() => Date.now())

  if (isAdmin === undefined) return <ListSkeleton label="Cargando" />
  if (!isAdmin) return <NotAdmin />

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '' || v === 'all') next.delete(k)
      else next.set(k, v)
    }
    setParams(next, { replace: true })
  }

  const s = stats.data
  return (
    <>
      <PageHeader
        title="Administración"
        description={
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
            Cuentas de Cotiza, planes y pagos. Solo lo ven los administradores.
          </span>
        }
      />

      <section aria-label="Resumen" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Cuentas" value={s?.accounts} hint={s ? `${s.newThisWeek} nuevas esta semana` : undefined} />
        <Stat label="En prueba" value={s?.trial} />
        <Stat label="Pagadas" value={s?.active} />
        <Stat label="Vencidas" value={s ? s.expired + s.suspended : undefined} hint={s?.suspended ? `${s.suspended} suspendidas` : undefined} />
        <div className="col-span-2 lg:col-span-1">
          <Stat label="Ingresos del mes" value={s ? formatMoney(s.revenueThisMonth, 'PEN') : undefined} hint="Pagos registrados aquí" />
        </div>
      </section>

      <div className="mb-5 flex flex-col gap-3">
        <SearchField label="Buscar cuentas" placeholder="Negocio, RUC, nombre o correo" value={search} onChange={(v) => update({ q: v, p: null })} />
        <Segmented label="Estado" hideLabel wrapOnMobile value={status} onChange={(v) => update({ estado: v, p: null })} options={FILTERS} />
      </div>

      {isLoading ? (
        <ListSkeleton label="Cargando cuentas" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : data && data.rows.length === 0 ? (
        <EmptyState
          art={<SearchEmptyArt />}
          title="No hay cuentas para mostrar"
          description={search ? `Revisa cómo escribiste “${search}” o prueba con el correo.` : 'Cambia el filtro de estado para ver otras cuentas.'}
        />
      ) : (
        <>
          <p className="mb-3 text-[0.9375rem] text-ink-2" aria-live="polite">
            {data?.total === 1 ? '1 cuenta' : `${data?.total ?? 0} cuentas`}
          </p>
          <ul className={`flex flex-col gap-2.5 transition-opacity ${isFetching ? 'opacity-70' : ''}`} aria-label="Lista de cuentas">
            <AnimatePresence initial={false}>{data?.rows.map((a) => <AccountItem key={a.companyId} a={a} now={now} />)}</AnimatePresence>
          </ul>
          {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} label="cuentas" onPage={(p) => update({ p: String(p) })} />}
        </>
      )}
    </>
  )
}
