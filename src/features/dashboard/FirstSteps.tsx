import { m } from 'motion/react'
import { ArrowRight, Check, FilePlus2, Info, Lock } from 'lucide-react'
import type { ReactNode } from 'react'
import { ClientsTileArt, ProductsTileArt, QuotesTileArt } from '@/components/illustrations/HomeIllustrations'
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
  children?: ReactNode
}

function Step({ number, state, title, text, Art, children }: StepProps) {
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
            {state === 'pending' && number === 3 && <Lock className="size-3.5 shrink-0" aria-hidden="true" />}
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
  counts: HomeCounts
  inProgress: boolean
  onStart: () => void
}

/** Guía de primeros pasos: se muestra en el inicio hasta que el negocio tiene su primera cotización. */
export function FirstSteps({ counts, inProgress, onStart }: FirstStepsProps) {
  const hasClient = counts.clients > 0
  const hasProduct = counts.products > 0
  // Con una cotización a medio hacer siempre se puede continuar, aunque falte un paso.
  const canQuote = (hasClient && hasProduct) || inProgress
  const clientState: StepState = hasClient ? 'done' : 'current'
  const productState: StepState = hasProduct ? 'done' : hasClient ? 'current' : 'pending'
  const action = 'w-full shrink-0 sm:w-52'

  return (
    <m.section variants={staggerContainer} aria-labelledby="first-steps-title" className="mt-7 w-full max-w-3xl text-left">
      <m.div variants={cardEnter} className="text-center">
        <h2 id="first-steps-title" className="text-xl font-bold tracking-tight text-ink sm:text-[1.375rem]">
          Haz tu primera cotización en 3 pasos
        </h2>
        <p className="mx-auto mt-1 max-w-xl text-ink-2">Para cotizar necesitas un cliente y un producto o servicio.</p>
      </m.div>

      <m.ol variants={staggerContainer} className="mt-5 grid grid-cols-1 gap-3">
        <Step
          number={1}
          state={clientState}
          title="Agrega un cliente"
          text={hasClient ? 'Ya tienes a quién cotizarle.' : 'La persona o empresa que recibirá la cotización.'}
          Art={ClientsTileArt}
        >
          {!hasClient && (
            <ButtonLink to="/clientes/nuevo?volver=/" className={action} iconRight={<ArrowRight className="size-5" aria-hidden="true" />}>
              Agregar cliente
            </ButtonLink>
          )}
        </Step>
        <Step
          number={2}
          state={productState}
          title="Agrega un producto o servicio"
          text={hasProduct ? 'Ya tienes qué cotizar.' : 'Lo que vendes, con su precio.'}
          Art={ProductsTileArt}
        >
          {!hasProduct && (
            <ButtonLink
              to="/productos/nuevo?volver=/"
              variant={productState === 'current' ? 'primary' : 'secondary'}
              className={action}
              iconRight={productState === 'current' && <ArrowRight className="size-5" aria-hidden="true" />}
            >
              Agregar producto
            </ButtonLink>
          )}
        </Step>
        <Step
          number={3}
          state={hasClient && hasProduct ? 'current' : 'pending'}
          title="Crea tu cotización"
          text={canQuote ? 'Elige el cliente y los productos, y queda lista para enviar.' : 'Se activa cuando tengas un cliente y un producto.'}
          Art={QuotesTileArt}
        >
          {canQuote && (
            <Button onClick={onStart} className={action} icon={<FilePlus2 className="size-5 shrink-0" aria-hidden="true" />}>
              {inProgress ? 'Continuar cotización' : 'Crear cotización'}
            </Button>
          )}
        </Step>
      </m.ol>

      <m.p variants={cardEnter} className="mt-4 flex items-start gap-2.5 rounded-2xl bg-info-soft px-4 py-3 text-info-ink">
        <Info className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <span>
          <strong className="font-bold">Solo los registras una vez.</strong> Tus clientes y productos quedan guardados: en tu próxima cotización solo tendrás que elegirlos.
        </span>
      </m.p>
    </m.section>
  )
}
