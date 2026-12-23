import { AnimatePresence } from 'motion/react'
import { Archive, ArchiveRestore, Copy, History, Info, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { STATUS_META } from '@/components/ui/status-meta'
import { ErrorState } from '@/components/feedback/States'
import { useClient } from '@/features/clients/hooks'
import { useCompany } from '@/features/settings/hooks'
import { LIMA_TZ } from '@/lib/dates'
import { toUserError } from '@/lib/errors'
import type { HistoryEvent, QuotationStatus } from '@/types/domain'
import { toast } from '@/stores/toasts'
import { DeleteQuotationPanel } from './components/DeleteQuotationPanel'
import { DocumentActions } from './components/DocumentActions'
import { QuotationDocument } from './components/QuotationDocument'
import { StatusChanger } from './components/StatusChanger'
import { modelFromQuotation } from './documentModel'
import { draftFromQuotation, useDraft } from './draftStore'
import { useArchiveQuotation, useDeleteQuotation, useDuplicateQuotation, useQuotation } from './hooks'
import { canDelete } from './rules'
import { quoteEditorPath } from './useStartQuotation'

/** Historial: estados y ediciones (icono + texto). */
const EVENT_META: Record<HistoryEvent, (typeof STATUS_META)[QuotationStatus]> = {
  ...STATUS_META,
  edited: { label: 'Editada', className: 'bg-surface-2 text-ink ring-line-strong', Icon: Pencil },
}

const dateTimeFmt = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: LIMA_TZ })

export default function QuotationDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data: q, isLoading, isError, error, refetch } = useQuotation(id)
  const { data: company } = useCompany()
  const { data: client } = useClient(q?.clientId ?? undefined)
  const duplicate = useDuplicateQuotation()
  const del = useDeleteQuotation()
  const archive = useArchiveQuotation()
  const [confirmDelete, setConfirmDelete] = useState(false)
  // Al volver del editor (cambios guardados o edición cancelada) se limpia el borrador local.
  const leftEditor = Boolean((useLocation().state as { leftEditor?: boolean } | null)?.leftEditor)
  useEffect(() => {
    if (leftEditor && useDraft.getState().draft?.quotationId === id) useDraft.getState().clear()
  }, [leftEditor, id])

  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />
  if (isLoading || !q || !company) {
    return (
      <div className="flex flex-col gap-6" role="status" aria-label="Cargando cotización">
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-[32rem] rounded-card" />
      </div>
    )
  }

  const model = modelFromQuotation(q, company, client)
  const isDraft = q.status === 'draft'
  const deletable = canDelete(q)

  /** Borrador: se sigue editando. Emitida: se edita conservando su número. */
  const edit = () => {
    useDraft.getState().load(draftFromQuotation(q, { editIssued: true }))
    navigate(quoteEditorPath(true))
  }

  const onDuplicate = async () => {
    try {
      const copy = await duplicate.mutateAsync(q.id)
      useDraft.getState().load(draftFromQuotation(copy))
      toast.success('Creamos una copia', 'Es un borrador nuevo: revísalo y emítelo cuando esté listo.')
      navigate(quoteEditorPath(true))
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  }

  const onDelete = async () => {
    try {
      const r = await del.mutateAsync(q.id)
      if (useDraft.getState().draft?.quotationId === q.id) useDraft.getState().clear()
      navigate('/cotizaciones', { replace: true })
      if (r.deletedNumber) toast.success(`Cotización ${r.deletedNumber} eliminada`, `Tu próxima cotización será la ${r.nextNumber}.`, { sound: null })
      else toast.success('Borrador eliminado', undefined, { sound: null })
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  }

  /** Archivar o restaurar (las que el cliente ya recibió). Se queda en la página. */
  const toggleArchive = async () => {
    try {
      await archive.mutateAsync({ id: q.id, archived: !q.archived })
      if (q.archived) toast.success(`Cotización ${q.number} restaurada`, 'Vuelve a aparecer en tu lista.', { sound: null })
      else toast.success(`Cotización ${q.number} archivada`, 'La encuentras en Mis cotizaciones → Archivadas.', { sound: null })
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  }

  return (
    <div>
      <PageHeader
        back={q.archived ? { to: '/cotizaciones?ver=archivadas', label: 'Cotizaciones archivadas' } : { to: '/cotizaciones', label: 'Mis cotizaciones' }}
        title={q.number ? `Cotización ${q.number}` : 'Borrador de cotización'}
        description={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-ink">{q.clientName}</span>
            <StatusBadge status={q.status} />
            {q.archived && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-3 py-1 text-[0.9375rem] font-semibold text-warning-ink">
                <Archive className="size-4" aria-hidden="true" />
                Archivada
              </span>
            )}
          </span>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="order-2 lg:order-1">
          <QuotationDocument model={model} />
        </div>

        <aside className="order-1 flex flex-col gap-4 lg:sticky lg:top-28 lg:order-2 lg:self-start">
          {isDraft ? (
            <Card className="flex flex-col gap-3 p-5">
              <p className="flex items-start gap-2 text-ink-2">
                <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                Es un borrador: aún no tiene número ni cuenta para tu plan.
              </p>
              <Button block onClick={edit} icon={<Pencil className="size-5" aria-hidden="true" />}>
                Continuar editando
              </Button>
              {!confirmDelete && (
                <Button variant="danger" block onClick={() => setConfirmDelete(true)} icon={<Trash2 className="size-5" aria-hidden="true" />}>
                  Eliminar borrador
                </Button>
              )}
              <AnimatePresence initial={false}>
                {confirmDelete && <DeleteQuotationPanel key="confirm" q={q} loading={del.isPending} onConfirm={() => void onDelete()} onCancel={() => setConfirmDelete(false)} />}
              </AnimatePresence>
            </Card>
          ) : (
            <>
              {q.archived && (
                <Card className="flex flex-col gap-3 p-5">
                  <p className="flex items-start gap-2 text-ink">
                    <Archive className="mt-0.5 size-5 shrink-0 text-warning-ink" aria-hidden="true" />
                    <span>
                      <strong className="font-bold">Está archivada.</strong> No aparece en tu lista y conserva el número {q.number}. Para cambiar su estado o editarla, restáurala.
                    </span>
                  </p>
                  <Button block data-sound="restore" loading={archive.isPending} onClick={() => void toggleArchive()} icon={<ArchiveRestore className="size-5" aria-hidden="true" />}>
                    Restaurar cotización
                  </Button>
                </Card>
              )}
              <Card className="p-5">
                <DocumentActions model={model} layout="stack" />
              </Card>
              {!q.archived && (
                <Card className="p-5">
                  <StatusChanger id={q.id} status={q.status} />
                </Card>
              )}
              <Card className="flex flex-col gap-3 p-5">
                {!q.archived && (
                  <>
                    <Button variant="secondary" block onClick={edit} icon={<Pencil className="size-5 text-primary" aria-hidden="true" />}>
                      Editar cotización
                    </Button>
                    <p className="flex items-start gap-2 text-[0.9375rem] text-ink-2">
                      <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                      Al editarla conserva el número {q.number}. Si prefieres una cotización aparte con número nuevo, duplícala.
                    </p>
                  </>
                )}
                <Button variant="secondary" block loading={duplicate.isPending} onClick={() => void onDuplicate()} icon={<Copy className="size-5 text-primary" aria-hidden="true" />}>
                  Duplicar cotización
                </Button>
                {deletable ? (
                  <>
                    {!confirmDelete && (
                      <Button variant="ghost" block onClick={() => setConfirmDelete(true)} icon={<Trash2 className="size-5 text-danger" aria-hidden="true" />}>
                        Eliminar cotización
                      </Button>
                    )}
                    <AnimatePresence initial={false}>
                      {confirmDelete && <DeleteQuotationPanel key="confirm" q={q} loading={del.isPending} onConfirm={() => void onDelete()} onCancel={() => setConfirmDelete(false)} />}
                    </AnimatePresence>
                  </>
                ) : (
                  !q.archived && (
                    <>
                      <Button variant="ghost" block data-sound="archive" loading={archive.isPending} onClick={() => void toggleArchive()} icon={<Archive className="size-5 text-primary" aria-hidden="true" />}>
                        Archivar cotización
                      </Button>
                      <p className="text-center text-sm text-ink-2">
                        Ya se la enviaste a tu cliente, por eso no se elimina. Archivada sale de tu lista, conserva su número y la puedes restaurar.
                      </p>
                    </>
                  )
                )}
              </Card>
            </>
          )}

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
              <History className="size-5 text-primary" aria-hidden="true" />
              Historial
            </h2>
            <ol className="mt-4 flex flex-col gap-0">
              {[...q.statusHistory].reverse().map((h, i, arr) => {
                const meta = EVENT_META[h.status]
                return (
                  <li key={`${h.status}-${h.at}`} className="relative flex gap-3 pb-4 last:pb-0">
                    {i < arr.length - 1 && <span className="absolute top-8 left-[15px] h-[calc(100%-1.5rem)] w-0.5 bg-line" aria-hidden="true" />}
                    <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ring-1 ring-inset ${meta.className}`}>
                      <meta.Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-semibold text-ink">{meta.label}</p>
                      <p className="text-sm text-ink-2">{dateTimeFmt.format(new Date(h.at))}</p>
                    </div>
                  </li>
                )
              })}
            </ol>
          </Card>
        </aside>
      </div>
    </div>
  )
}
