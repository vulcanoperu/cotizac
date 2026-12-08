import { AnimatePresence, m } from 'motion/react'
import { Building2, Check, Info, LoaderCircle, Pencil, User, UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { SearchField } from '@/components/forms/SearchField'
import { listItem } from '@/components/motion/tokens'
import { ButtonLink } from '@/components/ui/Button'
import { ListSkeleton } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/feedback/States'
import { useClient, useClientList, useDocumentInfo } from '@/features/clients/hooks'
import { formatPhone, isValidDni, isValidRuc } from '@/lib/validation/peru'
import { cn } from '@/utils/cn'
import type { Client } from '@/types/domain'
import { CLIENT_PICKER_PAGE_SIZE } from '../hooks'

interface ClientPickerProps {
  selectedId: string | null
  onSelect: (id: string) => void
  /** Ruta a la que volver tras registrar un cliente nuevo */
  returnTo: string
  compact?: boolean
}

function ClientRow({ client, selected, onSelect, returnTo }: { client: Client; selected: boolean; onSelect: () => void; returnTo: string }) {
  const Icon = client.kind === 'company' ? Building2 : User
  return (
    <m.li
      variants={listItem}
      initial="initial"
      animate="animate"
      exit="exit"
      layout="position"
      className={cn(
        'overflow-hidden rounded-[20px] border transition-[border-color,background-color,box-shadow] duration-150',
        selected ? 'border-primary bg-primary-softer shadow-[0_0_0_3px_var(--c-primary-soft)]' : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2',
      )}
    >
      <button type="button" aria-pressed={selected} onClick={onSelect} className="flex w-full items-center gap-4 p-4 text-left">
        <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-2xl', client.kind === 'company' ? 'bg-primary-soft text-primary' : 'bg-accent-soft text-[#9a5a12]')}>
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[1.0625rem] font-bold text-ink">{client.name}</span>
          <span className="block truncate text-[0.9375rem] text-ink-2">
            {[client.documentNumber && (client.documentNumber.length === 11 ? `RUC ${client.documentNumber}` : `DNI ${client.documentNumber}`), client.phone && formatPhone(client.phone)]
              .filter(Boolean)
              .join(' · ') || 'Sin datos de contacto'}
          </span>
        </span>
        <span
          className={cn('flex size-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors', selected ? 'border-primary bg-primary text-on-primary' : 'border-line-strong')}
          aria-hidden="true"
        >
          {selected && <Check className="size-4" strokeWidth={3} />}
        </span>
      </button>
      {/* Corregir los datos del cliente elegido sin perder la cotización (vuelve aquí al guardar). */}
      {selected && (
        <div className="border-t border-line px-4 py-1 pl-[5.25rem]">
          <Link
            to={`/clientes/${client.id}/editar?volver=${encodeURIComponent(returnTo)}`}
            className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 font-semibold text-primary hover:bg-primary-soft"
          >
            <Pencil className="size-4" aria-hidden="true" />
            Editar datos{client.documentNumber ? '' : client.kind === 'company' ? ' o agregar RUC' : ' o agregar DNI'}
          </Link>
        </div>
      )}
    </m.li>
  )
}

/** El texto buscado, si es un DNI o RUC válido ('' si no lo es). */
function documentInSearch(search: string): string {
  const raw = search.trim()
  if (!/^[\d\s.-]+$/.test(raw)) return ''
  const digits = raw.replace(/\D/g, '')
  return isValidRuc(digits) || isValidDni(digits) ? digits : ''
}

/**
 * Un DNI o RUC que no está entre tus clientes: se busca en RENIEC/SUNAT y se ofrece
 * registrarlo (el formulario llega con el número y los datos ya cargados).
 */
function RegistryMatch({ numero, returnTo }: { numero: string; returnTo: string }) {
  const { data, isPending, isError } = useDocumentInfo(numero)
  const isRuc = numero.length === 11
  const docLabel = isRuc ? 'RUC' : 'DNI'
  const source = isRuc ? 'SUNAT' : 'RENIEC'
  const to = `/clientes/nuevo?documento=${numero}&volver=${encodeURIComponent(returnTo)}`
  const Icon = numero.startsWith('20') ? Building2 : User

  let content
  if (isPending) {
    content = (
      <p className="flex items-center justify-center gap-2 text-ink-2">
        <LoaderCircle className="size-5 animate-spin text-primary" aria-hidden="true" />
        No está entre tus clientes. Buscando el {docLabel} en {source}…
      </p>
    )
  } else if (data?.found) {
    content = (
      <>
        <p className="text-[0.9375rem] text-ink-2">No está entre tus clientes, pero lo encontramos en {source}:</p>
        <div className="mt-3 flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <Icon className="size-6" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-[1.0625rem] font-bold break-words text-ink">{data.name}</span>
            <span className="tabular block text-[0.9375rem] text-ink-2">
              {docLabel} {numero}
            </span>
          </span>
        </div>
        <ButtonLink to={to} size="md" icon={<UserPlus className="size-5" aria-hidden="true" />} className="mt-4 w-full sm:w-auto">
          Registrarlo como cliente
        </ButtonLink>
        <p className="mt-3 flex items-start gap-2 text-sm text-ink-2">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          ¿Ya lo registraste sin {docLabel}? Búscalo por su nombre, elígelo y toca “Editar datos” para agregarlo.
        </p>
      </>
    )
  } else {
    content = (
      <div className="text-center">
        <p className="font-semibold text-ink">No encontramos “{numero}”</p>
        <p className="mt-1 text-ink-2">
          {isError ? `No pudimos consultar ${source} en este momento.` : `Tampoco aparece en ${source}.`} Puedes registrarlo escribiendo sus datos.
        </p>
        <ButtonLink to={to} variant="secondary" size="md" icon={<UserPlus className="size-5 text-primary" aria-hidden="true" />} className="mt-4">
          Registrar con este {docLabel}
        </ButtonLink>
      </div>
    )
  }
  return (
    <div role="status" aria-live="polite" className="rounded-[20px] border border-dashed border-line-strong bg-surface p-5 sm:p-6">
      {content}
    </div>
  )
}

/** Paso “¿Para quién vamos a cotizar?”: buscar, elegir o registrar cliente. */
export function ClientPicker({ selectedId, onSelect, returnTo, compact }: ClientPickerProps) {
  const [search, setSearch] = useState('')
  const { data, isLoading, isError, error, refetch, isFetching } = useClientList({ search, page: 1, pageSize: compact ? 4 : CLIENT_PICKER_PAGE_SIZE })
  const { data: selected } = useClient(selectedId ?? undefined)
  const rows = data?.rows ?? []
  const showSelectedFirst = selected && !rows.some((r) => r.id === selected.id) && !search
  // Un DNI/RUC escrito en el buscador se consulta en RENIEC/SUNAT solo si no está entre tus
  // clientes y tras una pausa (así no se gasta una consulta con un número a medio escribir).
  const typedDocument = documentInSearch(search)
  const [registryNumber, setRegistryNumber] = useState('')
  useEffect(() => {
    const t = window.setTimeout(() => setRegistryNumber(typedDocument), typedDocument ? 400 : 0)
    return () => window.clearTimeout(t)
  }, [typedDocument])
  const searchRegistry = registryNumber !== '' && registryNumber === typedDocument && !isFetching && rows.length === 0

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchField className="flex-1" label="Buscar cliente" placeholder="Busca por nombre, DNI o RUC" value={search} onChange={setSearch} />
        <ButtonLink
          to={`/clientes/nuevo?volver=${encodeURIComponent(returnTo)}`}
          variant="secondary"
          icon={<UserPlus className="size-5 text-primary" aria-hidden="true" />}
        >
          Cliente nuevo
        </ButtonLink>
      </div>

      {isLoading ? (
        <ListSkeleton rows={compact ? 3 : 4} label="Cargando clientes" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : searchRegistry ? (
        <RegistryMatch numero={registryNumber} returnTo={returnTo} />
      ) : rows.length === 0 && !showSelectedFirst ? (
        <div className="rounded-[20px] border border-dashed border-line-strong p-6 text-center">
          <p className="font-semibold text-ink">{search ? `No encontramos “${search}”` : 'Todavía no tienes clientes'}</p>
          <p className="mt-1 text-ink-2">Registra uno nuevo y volverás aquí con todo lo que ya avanzaste.</p>
        </div>
      ) : (
        <ul className={cn('flex flex-col gap-2.5 transition-opacity', isFetching && 'opacity-70')} aria-label="Clientes">
          <AnimatePresence initial={false}>
            {showSelectedFirst && <ClientRow key={selected.id} client={selected} selected onSelect={() => onSelect(selected.id)} returnTo={returnTo} />}
            {rows.map((c) => (
              <ClientRow key={c.id} client={c} selected={c.id === selectedId} onSelect={() => onSelect(c.id)} returnTo={returnTo} />
            ))}
          </AnimatePresence>
        </ul>
      )}
      {data && data.total > rows.length && (
        <p className="text-[0.9375rem] text-ink-2">
          Mostrando {rows.length} de {data.total}. Escribe en el buscador para encontrar a otros clientes.
        </p>
      )}
    </div>
  )
}
