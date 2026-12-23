import { m } from 'motion/react'
import { ArrowRight, Check, FilePlus2, Info, Lock } from 'lucide-react'
import type { ReactNode } from 'react'
import { BusinessTileArt, ClientsTileArt, ProductsTileArt, QuotesTileArt } from '@/components/illustrations/HomeIllustrations'
import { cardEnter, staggerContainer } from '@/components/motion/tokens'
import { Button, ButtonLink } from '@/components/ui/Button'
import type { HomeCounts } from '@/services/api'
import { cn } from '@/utils/cn'

type StepState = 'done' | 'current' | 'pending'

const STATE_LABEL: Record<StepState, string> = { done: 'Listo', current: 'Sigue este paso', pending: 'Pendiente' }

interface StepProps {
  number: number
  state: StepState
  title: string
  text: string
  Art: typeof ClientsTileArt
  /** Aún no se puede hacer (falta un paso anterior) */
  locked?: boolean
  children?: ReactNode
}

function Step({ number, state, title, text, Art, locked, children }: StepProps) {
  return (
    <m.li
      variants={cardEnter}
      aria-current={state === 'current' ? 'step' : undefined}
      className={cn(
        'flex flex-col gap-4 rounded-card border bg-surface p-4 sm:flex-row sm:items-center sm:p-5',
        state === 'current' ? 'border-primary shadow-soft' : 'border-line',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <span className="w-14 shrink-0 sm:w-16">
          <Art />
        </span>
        <div className="min-w-0">
          <p className={cn('flex items-center gap-1.5 text-sm font-semibold', state === 'done' ? 'text-success' : state === 'current' ? 'text-primary' : 'text-ink-2')}>
            {state === 'done' && <Check className="size-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />}
            {locked && <Lock className="size-3.5 shrink-0" aria-hidden="true" />}
            Paso {number} · {STATE_LABEL[state]}
          </p>
          <h3 className="mt-0.5 text-lg leading-snug font-bold text-ink">{title}</h3>
          <p className="mt-0.5 text-ink-2">{text}</p>
        </div>
      </div>
      {children}
    </m.li>
  )
}

interface FirstStepsProps {
  businessReady: boolean
  counts: HomeCounts
  inProgress: boolean
  onStart: () => void
}

/** Guía de primeros pasos: se muestra en el inicio hasta que el negocio tiene su primera cotización. */
export function FirstSteps({ businessReady, counts, inProgress, onStart }: FirstStepsProps) {
  const hasClient = counts.clients > 0
  const hasProduct = counts.products > 0
  // Con una cotización a medio hacer siempre se puede continuar, aunque falte un paso.
  const canQuote = (hasClient && hasProduct) || inProgress
  // Se destaca un solo paso: el primero que falta. Los demás se pueden hacer en cualquier orden.
  const done = [businessReady, hasClient, hasProduct, false]
  const next = done.indexOf(false)
  const [businessState, clientState, productState, quoteState] = done.map((d, i): StepState => (d ? 'done' : i === next ? 'current' : 'pending')) as [StepState, StepState, StepState, StepState]
  const variant = (s: StepState) => (s === 'current' ? 'primary' : 'secondary')
  const arrow = (s: StepState) => s === 'current' && <ArrowRight className="size-5 shrink-0" aria-hidden="true" />
  const action = 'w-full shrink-0 sm:w-56'

  return (
    <m.section variants={staggerContainer} aria-labelledby="first-steps-title" className="mt-7 w-full max-w-3xl text-left">
      <m.div variants={cardEnter} className="text-center">
        <h2 id="first-steps-title" className="text-xl font-bold tracking-tight text-ink sm:text-[1.375rem]">
          Haz tu primera cotización en 4 pasos
        </h2>
        <p className="mx-auto mt-1 max-w-xl text-ink-2">Necesitas los datos de tu negocio, un cliente y un producto o servicio.</p>
      </m.div>

      <m.ol variants={staggerContainer} className="mt-5 grid grid-cols-1 gap-3">
        <Step
          number={1}
          state={businessState}
          title="Completa los datos de tu negocio"
          text={businessReady ? 'Ya van en la cabecera de tus cotizaciones.' : 'Nombre comercial, razón social, RUC y dirección: van en la cabecera de todas tus cotizaciones.'}
          Art={BusinessTileArt}
        >
          {!businessReady && (
            <ButtonLink to="/configuracion/negocio?volver=/" className={action} iconRight={arrow(businessState)}>
              Completar datos
            </ButtonLink>
          )}
        </Step>
        <Step
          number={2}
          state={clientState}
          title="Agrega un cliente"
          text={hasClient ? 'Ya tienes a quién cotizarle.' : 'La persona o empresa que recibirá la cotización.'}
          Art={ClientsTileArt}
        >
          {!hasClient && (
            <ButtonLink to="/clientes/nuevo?volver=/" variant={variant(clientState)} className={action} iconRight={arrow(clientState)}>
              Agregar cliente
            </ButtonLink>
          )}
        </Step>
        <Step
          number={3}
          state={productState}
          title="Agrega un producto o servicio"
          text={hasProduct ? 'Ya tienes qué cotizar.' : 'Lo que vendes, con su precio.'}
          Art={ProductsTileArt}
        >
          {!hasProduct && (
            <ButtonLink to="/productos/nuevo?volver=/" variant={variant(productState)} className={action} iconRight={arrow(productState)}>
              Agregar producto
            </ButtonLink>
          )}
        </Step>
        <Step
          number={4}
          state={quoteState}
          locked={!canQuote}
          title="Crea tu cotización"
          text={canQuote ? 'Elige el cliente y los productos, y queda lista para enviar.' : 'Se activa cuando tengas un cliente y un producto.'}
          Art={QuotesTileArt}
        >
          {canQuote && (
            <Button onClick={onStart} variant={variant(quoteState)} className={action} icon={<FilePlus2 className="size-5 shrink-0" aria-hidden="true" />}>
              {inProgress ? 'Continuar cotización' : 'Crear cotización'}
            </Button>
          )}
        </Step>
      </m.ol>

      <m.p variants={cardEnter} className="mt-4 flex items-start gap-2.5 rounded-2xl bg-info-soft px-4 py-3 text-info-ink">
        <Info className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <span>
          <strong className="font-bold">Todo esto se llena una sola vez.</strong> Los datos de tu negocio se repiten solos en cada cotización, y tus clientes y productos quedan guardados: la próxima vez solo tendrás que elegirlos.
        </span>
      </m.p>
    </m.section>
  )
}
