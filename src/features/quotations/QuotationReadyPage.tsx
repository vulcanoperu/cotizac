import { m } from 'motion/react'
import { Eye, FilePlus2, Send } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useLocation, useParams } from 'react-router'
import { SuccessArt } from '@/components/illustrations/Illustrations'
import { cardEnter, staggerContainer } from '@/components/motion/tokens'
import { Scene3D } from '@/components/three/Scene3D'
import { AnimatedMoney } from '@/components/ui/AnimatedMoney'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/feedback/States'
import { useClient } from '@/features/clients/hooks'
import { useCompany } from '@/features/settings/hooks'
import { celebrateMilestone } from '@/lib/celebrate'
import { usePreferences } from '@/stores/preferences'
import { DocumentActions } from './components/DocumentActions'
import { modelFromQuotation } from './documentModel'
import { useDraft } from './draftStore'
import { useChangeStatus, useQuotation } from './hooks'
import { useStartQuotation } from './useStartQuotation'

/** Pantalla final: “¡Tu cotización está lista!” */
export default function QuotationReadyPage() {
  const { id } = useParams()
  const location = useLocation()
  const justIssued = Boolean((location.state as { justIssued?: boolean } | null)?.justIssued)
  const { data: q, isLoading, isError, error, refetch } = useQuotation(id)
  const { data: company } = useCompany()
  const { data: client } = useClient(q?.clientId ?? undefined)
  const start = useStartQuotation()
  const celebrated = usePreferences((s) => s.celebratedFirstQuote)
  const fired = useRef(false)
  const change = useChangeStatus()

  // Recién emitida: el borrador local ya no se necesita.
  useEffect(() => {
    if (justIssued) useDraft.getState().clear()
  }, [justIssued])

  // Confeti solo para la PRIMERA cotización emitida en este dispositivo.
  useEffect(() => {
    if (!justIssued || celebrated || fired.current || !q) return
    fired.current = true
    usePreferences.getState().markCelebrated()
    const t = window.setTimeout(() => void celebrateMilestone(), 350)
    return () => window.clearTimeout(t)
  }, [justIssued, celebrated, q])

  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />
  if (isLoading || !q || !company) return <Skeleton className="mx-auto h-[32rem] max-w-xl rounded-card" />

  const model = modelFromQuotation(q, company, client)

  return (
    <m.div variants={staggerContainer} initial="initial" animate="animate" className="mx-auto flex max-w-xl flex-col items-center text-center">
      <m.div variants={cardEnter} className="relative h-56 w-full sm:h-64">
        <Scene3D className="h-full w-full" variant="celebrate" fallback={<SuccessArt className="mx-auto h-full w-auto" />} />
      </m.div>
      <m.h1 variants={cardEnter} className="mt-2 text-[2rem] leading-tight font-extrabold tracking-tight text-ink sm:text-[2.5rem]" aria-live="polite">
        ¡Tu cotización está lista!
      </m.h1>
      <m.p variants={cardEnter} className="mt-2 text-lg text-ink-2">
        Ya tiene número y quedó guardada en tu historial.
      </m.p>

      <m.dl variants={cardEnter} className="mt-6 grid w-full grid-cols-1 gap-px sm:grid-cols-2 overflow-hidden rounded-card border border-line bg-line text-left shadow-soft">
        <div className="bg-surface p-4">
          <dt className="text-sm font-semibold text-ink-2">Número</dt>
          <dd className="text-lg font-extrabold text-ink">{q.number}</dd>
        </div>
        <div className="bg-surface p-4">
          <dt className="text-sm font-semibold text-ink-2">Cliente</dt>
          <dd className="text-lg font-bold break-words text-ink">{q.clientName}</dd>
        </div>
        <div className="bg-primary-softer p-4 sm:col-span-2">
          <dt className="text-sm font-semibold text-ink-2">Importe total</dt>
          <dd>
            <AnimatedMoney value={q.total} currency={q.currency} className="text-money font-extrabold text-ink" symbolClassName="text-xl" />
          </dd>
        </div>
      </m.dl>

      <m.div variants={cardEnter} className="mt-6 w-full text-left">
        <DocumentActions model={model} layout="stack" />
      </m.div>

      <m.div variants={cardEnter} className="mt-3 grid w-full gap-3 sm:grid-cols-2">
        <ButtonLink to={`/cotizaciones/${q.id}`} variant="secondary" icon={<Eye className="size-5 text-primary" aria-hidden="true" />}>
          Ver cotización
        </ButtonLink>
        <Button variant="ghost" onClick={() => void start()} icon={<FilePlus2 className="size-5" aria-hidden="true" />}>
          Crear otra cotización
        </Button>
      </m.div>
      {q.status === 'issued' ? (
        <m.div variants={cardEnter} className="mt-6 w-full rounded-[20px] border border-dashed border-line-strong p-4">
          <p className="text-ink-2">¿Ya se la enviaste a tu cliente? Márcala para llevar el control.</p>
          <Button variant="secondary" size="md" className="mt-3" loading={change.isPending} onClick={() => change.mutate({ id: q.id, status: 'sent' })} icon={<Send className="size-5 text-info" aria-hidden="true" />}>
            Sí, marcar como enviada
          </Button>
        </m.div>
      ) : q.status === 'sent' && justIssued ? (
        <m.p variants={cardEnter} role="status" className="mt-6 font-semibold text-success">
          Marcada como enviada. Puedes cambiar su estado cuando quieras.
        </m.p>
      ) : null}
    </m.div>
  )
}
