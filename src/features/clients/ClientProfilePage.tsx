import { AnimatePresence, m } from 'motion/react'
import { Archive, ArchiveRestore, Building2, CalendarDays, FilePlus2, Info, Mail, MapPin, Pencil, Phone, Plus, StickyNote, Trash2, User } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ConfirmDeletePanel } from '@/components/feedback/ConfirmDeletePanel'
import { QuotesArt } from '@/components/illustrations/Illustrations'
import { cardEnter, staggerContainer } from '@/components/motion/tokens'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card, SectionTitle } from '@/components/ui/Card'
import { ListSkeleton, Skeleton } from '@/components/ui/Skeleton'
import { EmptyState, ErrorState } from '@/components/feedback/States'
import { QuotationListItem } from '@/features/quotations/components/QuotationListItem'
import { useQuotationList } from '@/features/quotations/hooks'
import { useStartQuotation } from '@/features/quotations/useStartQuotation'
import { formatMoney } from '@/lib/currency/format'
import { isZeroMoney } from '@/lib/currency/money'
import { formatDateLong } from '@/lib/dates'
import { toUserError } from '@/lib/errors'
import { formatPhone } from '@/lib/validation/peru'
import type { MoneyByCurrency } from '@/services/api'
import { toast } from '@/stores/toasts'
import { useArchiveClient, useClient, useClientInUse, useClientStats, useDeleteClient } from './hooks'

function MoneyText({ value }: { value: MoneyByCurrency }) {
  const parts = [!isZeroMoney(value.PEN) && formatMoney(value.PEN, 'PEN'), !isZeroMoney(value.USD) && formatMoney(value.USD, 'USD')].filter(Boolean)
  return <>{parts.length ? parts.map((p) => <span key={String(p)} className="block">{p}</span>) : formatMoney('0', 'PEN')}</>
}

export default function ClientProfilePage() {
  const { id } = useParams()
  const { data: client, isLoading, isError, error, refetch } = useClient(id)
  const { data: stats } = useClientStats(id)
  const history = useQuotationList({ clientId: id, archived: 'all', pageSize: 20 })
  const archive = useArchiveClient()
  const start = useStartQuotation()
  const navigate = useNavigate()
  // Solo se elimina si nunca tuvo cotizaciones (ni borradores); si no, se archiva.
  const { data: inUse } = useClientInUse(id)
  const remove = useDeleteClient()
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (isError && !remove.isSuccess) return <ErrorState error={error} onRetry={() => void refetch()} />
  if (isLoading || !client) {
    return (
      <div className="flex flex-col gap-6" role="status" aria-label="Cargando cliente">
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-40 rounded-card" />
        <ListSkeleton rows={3} />
      </div>
    )
  }

  const Icon = client.kind === 'company' ? Building2 : User
  const toggleArchive = async () => {
    try {
      await archive.mutateAsync({ id: client.id, archived: !client.archived })
      toast.success(client.archived ? 'Cliente restaurado' : 'Cliente archivado', client.archived ? 'Vuelve a aparecer en tu lista.' : 'Sus cotizaciones se conservan en tu historial.', { sound: null })
      void refetch()
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  }

  const onDelete = async () => {
    try {
      await remove.mutateAsync(client.id)
      toast.success('Cliente eliminado', client.name, { sound: null })
      navigate('/clientes', { replace: true })
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
      setConfirmDelete(false)
    }
  }

  const contact = [
    { Icon: Phone, label: 'Teléfono', value: client.phone && formatPhone(client.phone) },
    { Icon: Mail, label: 'Correo', value: client.email },
    { Icon: MapPin, label: 'Dirección', value: client.address },
    { Icon: User, label: 'Contacto', value: client.contactName },
  ].filter((c) => c.value)

  return (
    <m.div variants={staggerContainer} initial="initial" animate="animate">
      <PageHeader
        back={{ to: '/clientes', label: 'Mis clientes' }}
        title={client.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-[0.9375rem] font-semibold text-ink-2">
              <Icon className="size-4" aria-hidden="true" />
              {client.kind === 'company' ? 'Empresa' : 'Persona'}
            </span>
            {client.documentNumber ? (
              <span className="tabular">{client.documentNumber.length === 11 ? 'RUC' : 'DNI'} {client.documentNumber}</span>
            ) : (
              !client.archived && (
                <Link to={`/clientes/${client.id}/editar`} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 font-semibold text-primary hover:bg-primary-soft">
                  <Plus className="size-4" aria-hidden="true" />
                  Agregar {client.kind === 'company' ? 'RUC' : 'DNI'}
                </Link>
              )
            )}
            {client.archived && <span className="rounded-full bg-warning-soft px-3 py-1 text-[0.9375rem] font-semibold text-warning-ink">Archivado</span>}
          </span>
        }
        action={
          !client.archived && (
            <Button onClick={() => void start({ clientId: client.id })} icon={<FilePlus2 className="size-5" aria-hidden="true" />} block className="sm:w-auto">
              Nueva cotización
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_1.4fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-bold text-ink">Datos de contacto</h2>
          {contact.length ? (
            <dl className="mt-4 flex flex-col gap-4">
              {contact.map(({ Icon: I, label, value }) => (
                // dt y dd directamente dentro del div (estructura válida de lista de definiciones).
                <div key={label} className="relative pl-8">
                  <dt className="text-sm font-semibold text-ink-2">
                    <I className="absolute top-0.5 left-0 size-5 text-primary" aria-hidden="true" />
                    {label}
                  </dt>
                  <dd className="break-words text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-3 text-ink-2">Aún no registraste datos de contacto.</p>
          )}
          {client.notes && (
            <div className="mt-5 flex gap-3 rounded-2xl bg-accent-soft p-4">
              <StickyNote className="mt-0.5 size-5 shrink-0 text-[#9a5a12]" aria-hidden="true" />
              <p className="text-ink">{client.notes}</p>
            </div>
          )}
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <ButtonLink to={`/clientes/${client.id}/editar`} variant="secondary" size="md" icon={<Pencil className="size-4 text-primary" aria-hidden="true" />}>
              Editar
            </ButtonLink>
            <Button
              variant="ghost"
              size="md"
              loading={archive.isPending}
              data-sound={client.archived ? 'restore' : 'archive'}
              onClick={() => void toggleArchive()}
              icon={client.archived ? <ArchiveRestore className="size-4" aria-hidden="true" /> : <Archive className="size-4" aria-hidden="true" />}
            >
              {client.archived ? 'Restaurar' : 'Archivar'}
            </Button>
            {inUse === false && !confirmDelete && (
              <Button variant="danger" size="md" onClick={() => setConfirmDelete(true)} icon={<Trash2 className="size-4" aria-hidden="true" />}>
                Eliminar
              </Button>
            )}
          </div>
          <AnimatePresence initial={false}>
            {confirmDelete && (
              <div key="confirm" className="mt-4">
                <ConfirmDeletePanel
                  name={`a ${client.name}`}
                  details={['No tiene cotizaciones, así que ninguna cambia.', 'No se puede deshacer.']}
                  loading={remove.isPending}
                  onConfirm={() => void onDelete()}
                  onCancel={() => setConfirmDelete(false)}
                />
              </div>
            )}
          </AnimatePresence>
          {inUse && (
            <p className="mt-4 flex items-start gap-2 text-[0.9375rem] text-ink-2">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Ya tiene cotizaciones, por eso no se puede eliminar. Si ya no trabajas con este cliente, archívalo.
            </p>
          )}
        </Card>

        <m.div variants={cardEnter} className="grid grid-cols-2 gap-4">
          {[
            { label: 'Cotizaciones', value: stats ? <span className="tabular">{stats.quotations}</span> : null },
            { label: 'Última cotización', value: stats ? (stats.lastQuotationDate ? formatDateLong(stats.lastQuotationDate) : 'Ninguna aún') : null, icon: CalendarDays },
            { label: 'Monto cotizado', value: stats ? <MoneyText value={stats.quoted} /> : null },
            { label: 'Monto aceptado', value: stats ? <MoneyText value={stats.accepted} /> : null },
          ].map((s) => (
            <Card key={s.label} className="p-5">
              <p className="text-[0.9375rem] font-semibold text-ink-2">{s.label}</p>
              <div className="tabular mt-2 text-xl font-extrabold text-ink">{s.value ?? <Skeleton className="h-6 w-20" />}</div>
            </Card>
          ))}
        </m.div>
      </div>

      <section className="mt-10" aria-labelledby="history-title">
        <SectionTitle id="history-title">Historial de cotizaciones</SectionTitle>
        {history.isLoading ? (
          <ListSkeleton rows={3} />
        ) : history.data && history.data.rows.length === 0 ? (
          <EmptyState
            art={<QuotesArt />}
            title="Aún no hay cotizaciones"
            description={`Tu primera cotización para ${client.name} está a solo unos pasos.`}
            action={
              !client.archived && (
                <Button onClick={() => void start({ clientId: client.id })} icon={<FilePlus2 className="size-5" aria-hidden="true" />}>
                  Crear cotización
                </Button>
              )
            }
          />
        ) : (
          <ul className="flex flex-col gap-2.5">
            <AnimatePresence initial={false}>{history.data?.rows.map((q) => <QuotationListItem key={q.id} q={q} hideClient />)}</AnimatePresence>
          </ul>
        )}
      </section>
    </m.div>
  )
}
