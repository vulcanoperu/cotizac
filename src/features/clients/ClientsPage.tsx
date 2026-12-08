import { AnimatePresence, m } from 'motion/react'
import { Building2, ChevronRight, Phone, User, UserPlus } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { Segmented } from '@/components/forms/Segmented'
import { SearchField } from '@/components/forms/SearchField'
import { PeopleArt, SearchEmptyArt } from '@/components/illustrations/Illustrations'
import { listItem } from '@/components/motion/tokens'
import { PageHeader } from '@/components/navigation/PageHeader'
import { ButtonLink } from '@/components/ui/Button'
import { Pagination } from '@/components/ui/Pagination'
import { ListSkeleton } from '@/components/ui/Skeleton'
import { EmptyState, ErrorState } from '@/components/feedback/States'
import { formatPhone } from '@/lib/validation/peru'
import type { Client } from '@/types/domain'
import { clientsPageParams, useClientList } from './hooks'

function ClientItem({ c }: { c: Client }) {
  const Icon = c.kind === 'company' ? Building2 : User
  return (
    <m.li variants={listItem} initial="initial" animate="animate" exit="exit" layout="position">
      <Link
        to={`/clientes/${c.id}`}
        className="group grid grid-cols-[auto_1fr_auto] items-center gap-4 rounded-[20px] border border-line/80 bg-surface p-4 shadow-hair transition-[box-shadow,border-color] hover:border-line-strong hover:shadow-soft md:grid-cols-[auto_2fr_1fr_1fr_auto]"
      >
        <span className={c.kind === 'company' ? 'flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary' : 'flex size-12 items-center justify-center rounded-2xl bg-accent-soft text-[#9a5a12]'}>
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[1.0625rem] font-bold text-ink">{c.name}</span>
          <span className="block truncate text-[0.9375rem] text-ink-2 md:hidden">{[c.documentNumber, c.phone && formatPhone(c.phone)].filter(Boolean).join(' · ') || (c.kind === 'company' ? 'Empresa' : 'Persona')}</span>
          <span className="hidden text-[0.9375rem] text-ink-2 md:block">{c.kind === 'company' ? 'Empresa' : 'Persona'}{c.contactName ? ` · ${c.contactName}` : ''}</span>
        </span>
        <span className="tabular hidden text-ink-2 md:block">{c.documentNumber ? `${c.documentNumber.length === 11 ? 'RUC' : 'DNI'} ${c.documentNumber}` : '—'}</span>
        <span className="tabular hidden items-center gap-2 text-ink-2 md:flex">
          {c.phone ? (
            <>
              <Phone className="size-4" aria-hidden="true" /> {formatPhone(c.phone)}
            </>
          ) : (
            '—'
          )}
        </span>
        <ChevronRight className="size-5 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    </m.li>
  )
}

export default function ClientsPage() {
  const [params, setParams] = useSearchParams()
  const listParams = clientsPageParams(params)
  const { search, archived } = listParams
  const { data, isLoading, isError, error, refetch, isFetching } = useClientList(listParams)

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k)
      else next.set(k, v)
    }
    setParams(next, { replace: true })
  }

  const isEmptyCatalog = data && data.total === 0 && !search && !archived

  return (
    <>
      <PageHeader
        title="Mis clientes"
        description={data ? <span aria-live="polite">{data.total === 1 ? '1 cliente' : `${data.total} clientes`}{archived ? ' archivados' : ' registrados'}</span> : ' '}
        action={
          <ButtonLink to="/clientes/nuevo" icon={<UserPlus className="size-5" aria-hidden="true" />} block className="sm:w-auto">
            Agregar cliente
          </ButtonLink>
        }
      />

      {!isEmptyCatalog && (
        <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center">
          <SearchField className="flex-1" label="Buscar clientes" placeholder="Busca por nombre, DNI, RUC o teléfono" value={search} onChange={(v) => update({ q: v, p: null })} />
          <Segmented
            label="Mostrar"
            hideLabel
            className="md:w-72"
            value={archived ? 'archived' : 'active'}
            onChange={(v) => update({ ver: v === 'archived' ? 'archivados' : null, p: null })}
            options={[
              { value: 'active', label: 'Activos' },
              { value: 'archived', label: 'Archivados' },
            ]}
          />
        </div>
      )}

      {isLoading ? (
        <ListSkeleton label="Cargando clientes" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isEmptyCatalog ? (
        <EmptyState
          art={<PeopleArt />}
          title="Todavía no tienes clientes"
          description="Agrega el primero y comienza a construir tu negocio."
          action={
            <ButtonLink to="/clientes/nuevo" icon={<UserPlus className="size-5" aria-hidden="true" />}>
              Agregar mi primer cliente
            </ButtonLink>
          }
        />
      ) : data && data.rows.length === 0 ? (
        <EmptyState
          art={<SearchEmptyArt />}
          title={search ? 'No encontramos coincidencias' : 'No hay clientes archivados'}
          description={search ? `Revisa cómo escribiste “${search}” o prueba con el DNI o RUC.` : 'Los clientes que archives aparecerán aquí.'}
        />
      ) : (
        <>
          <ul className={`flex flex-col gap-2.5 transition-opacity ${isFetching ? 'opacity-70' : ''}`} aria-label="Lista de clientes">
            <AnimatePresence initial={false}>{data?.rows.map((c) => <ClientItem key={c.id} c={c} />)}</AnimatePresence>
          </ul>
          {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} label="clientes" onPage={(p) => update({ p: String(p) })} />}
        </>
      )}
    </>
  )
}
