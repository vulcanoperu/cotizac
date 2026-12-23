import { m } from 'motion/react'
import { ArrowRight, Check, FilePlus2, Package, Store, User, type LucideIcon } from 'lucide-react'
import { BusinessTileArt, ClientsTileArt, ProductsTileArt, QuotesTileArt } from '@/components/illustrations/HomeIllustrations'
import { cardEnter, staggerContainer } from '@/components/motion/tokens'
import { Button, ButtonLink } from '@/components/ui/Button'
import { BlankQuoteLink } from './BlankQuoteLink'
import type { HomeCounts } from '@/services/api'
import { cn } from '@/utils/cn'

type StepState = 'done' | 'current' | 'pending'

const STATE_LABEL: Record<StepState, string> = { done: 'listo', current: 'es el que sigue', pending: 'pendiente' }

interface StepInfo {
  label: string
  Art: typeof ClientsTileArt
  title: string
  text: string
  /** Sin destino: es el último paso (crear la cotización). */
  action: { label: string; to?: string }
}

const STEPS: StepInfo[] = [
  {
    label: 'Negocio',
    Art: BusinessTileArt,
    title: 'Llena los datos de tu negocio',
    text: 'Salen arriba en todas tus cotizaciones.',
    action: { label: 'Llenar mis datos', to: '/configuracion/negocio?volver=/' },
  },
  {
    label: 'Cliente',
    Art: ClientsTileArt,
    title: 'Agrega un cliente',
    text: 'La persona o empresa a la que le vas a cotizar.',
    action: { label: 'Agregar cliente', to: '/clientes/nuevo?volver=/' },
  },
  {
    label: 'Producto',
    Art: ProductsTileArt,
    title: 'Agrega lo que vendes',
    text: 'Un producto o servicio, con su precio.',
    action: { label: 'Agregar producto', to: '/productos/nuevo?volver=/' },
  },
  {
    label: 'Cotización',
    Art: QuotesTileArt,
    title: '¡Ya puedes cotizar!',
    text: 'Elige tu cliente y tu producto, y listo.',
    action: { label: 'Crear cotización' },
  },
]

/** Camino de 4 dibujos: qué está listo, cuál sigue y cuáles faltan. Solo informa; no se toca. */
function StepTrack({ states }: { states: StepState[] }) {
  return (
    <ol className="grid grid-cols-4">
      {STEPS.map(({ label, Art }, i) => {
        const state = states[i]!
        return (
          <li key={label} aria-current={state === 'current' ? 'step' : undefined} className="relative flex flex-col items-center gap-1.5 text-center">
            {i > 0 && (
              <span aria-hidden="true" className={cn('absolute top-7 right-1/2 h-1 w-full -translate-y-1/2 sm:top-8', states[i - 1] === 'done' ? 'bg-success' : 'bg-line')} />
            )}
            <span
              className={cn(
                'relative z-1 flex size-14 items-center justify-center rounded-full border-2 bg-surface sm:size-16',
                state === 'done' && 'border-success',
                state === 'current' && 'border-primary ring-4 ring-primary-soft',
                state === 'pending' && 'border-line',
              )}
            >
              <span className={cn('w-9 sm:w-10', state === 'pending' && 'opacity-40 grayscale')}>
                <Art />
              </span>
              {state === 'done' && (
                <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border-2 border-surface bg-success text-surface">
                  <Check className="size-3.5" strokeWidth={3.5} aria-hidden="true" />
                </span>
              )}
            </span>
            <span className={cn('text-sm sm:text-base', state === 'current' ? 'font-bold text-primary' : 'font-semibold text-ink-2')}>
              <span className="sr-only">Paso {i + 1}: </span>
              {label}
              <span className="sr-only"> ({STATE_LABEL[state]})</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function QuoteZone({ Icon, label, state, lines }: { Icon: LucideIcon; label: string; state: StepState; lines: string[] }) {
  return (
    <div
      className={cn(
        'flex items-center gap-2.5 rounded-xl border-2 px-3 py-2',
        state === 'done' && 'border-transparent bg-success-soft text-success-ink',
        state === 'current' && 'border-primary bg-primary-soft text-primary-ink',
        state === 'pending' && 'border-dashed border-line text-ink-2',
      )}
    >
      <Icon className="size-5 shrink-0" />
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm font-bold">{label}</span>
        <span className="mt-1 flex gap-1.5">
          {lines.map((w, i) => (
            <span key={i} className={cn('h-1.5 rounded-full', w, state === 'pending' ? 'bg-line' : 'bg-current opacity-35')} />
          ))}
        </span>
      </span>
      {state === 'done' && <Check className="size-5 shrink-0" strokeWidth={3} />}
    </div>
  )
}

/** Cotización en miniatura: cada paso llena una parte, para ver dónde va cada dato. */
function MiniQuote({ states, businessName }: { states: StepState[]; businessName?: string }) {
  return (
    <div aria-hidden="true" className="mx-auto flex w-full max-w-72 flex-col gap-2 rounded-2xl border border-line bg-surface p-3 shadow-lift sm:-rotate-1">
      <QuoteZone Icon={Store} label={businessName || 'Tu negocio'} state={states[0]!} lines={['w-16', 'w-10']} />
      <QuoteZone Icon={User} label="Tu cliente" state={states[1]!} lines={['w-20']} />
      <QuoteZone Icon={Package} label="Lo que vendes" state={states[2]!} lines={['w-14', 'w-8']} />
      <div className={cn('flex items-center justify-between rounded-xl px-3 py-2 text-sm font-bold', states[3] === 'current' ? 'bg-primary text-on-primary' : 'bg-surface-2 text-ink-2')}>
        <span>Total</span>
        <span>S/</span>
      </div>
    </div>
  )
}

interface FirstStepsProps {
  businessReady: boolean
  businessName?: string
  counts: HomeCounts
  inProgress: boolean
  onStart: () => void
  onStartBlank: () => void
}

/**
 * Guía de primeros pasos: se muestra en el inicio hasta que el negocio tiene su primera cotización.
 * Un solo paso a la vez y un solo botón principal, para que no haya forma de equivocarse.
 */
export function FirstSteps({ businessReady, businessName, counts, inProgress, onStart, onStartBlank }: FirstStepsProps) {
  const hasClient = counts.clients > 0
  const hasProduct = counts.products > 0
  const done = [businessReady, hasClient, hasProduct, false]
  const current = done.indexOf(false)
  const states = done.map((d, i): StepState => (d ? 'done' : i === current ? 'current' : 'pending'))
  const { title, text, action } = STEPS[current]!
  const isLast = current === STEPS.length - 1
  // La guía nunca impide cotizar: si ya se puede, se ofrece aunque falte un paso.
  const canSkip = !isLast && ((hasClient && hasProduct) || inProgress)
  const quoteLabel = inProgress ? 'Continuar cotización' : 'Crear cotización'

  return (
    <m.section variants={staggerContainer} aria-labelledby="first-steps-title" className="mt-2 w-full max-w-3xl">
      <m.h2 variants={cardEnter} id="first-steps-title" className="text-lg text-ink-2">
        Haz tu primera cotización en 4 pasos
      </m.h2>

      <m.div variants={cardEnter} className="mt-6">
        <StepTrack states={states} />
      </m.div>

      <m.div
        key={current}
        variants={cardEnter}
        initial="initial"
        animate="animate"
        className="mt-6 grid grid-cols-1 items-center gap-5 rounded-card border border-line/70 bg-surface p-5 shadow-soft sm:grid-cols-2 sm:gap-8 sm:p-8"
      >
        <div className="order-last">
          <MiniQuote states={states} businessName={businessName} />
        </div>
        <div className="sm:text-left">
          <p className="hidden font-semibold text-primary sm:block">Paso {current + 1} de 4</p>
          <h3 className="text-2xl leading-tight font-bold tracking-tight text-ink sm:mt-1">{title}</h3>
          <p className="mt-1.5 text-ink-2 sm:text-lg">{text}</p>
          {action.to ? (
            <ButtonLink to={action.to} block className="mt-5" iconRight={<ArrowRight className="size-5 shrink-0" aria-hidden="true" />}>
              {action.label}
            </ButtonLink>
          ) : (
            <Button onClick={onStart} block className="mt-5" icon={<FilePlus2 className="size-5 shrink-0" aria-hidden="true" />}>
              {quoteLabel}
            </Button>
          )}
          {canSkip && (
            <Button onClick={onStart} variant="ghost" size="md" block className="mt-2">
              {quoteLabel}
            </Button>
          )}
        </div>
      </m.div>

      <m.p variants={cardEnter} className="mx-auto mt-5 max-w-xl text-ink-2">
        <strong className="font-bold text-ink">Se llena una sola vez.</strong> Todo queda guardado para la próxima.
      </m.p>
      {/* Con una cotización a medio hacer no se ofrece: empezar otra borraría ese avance. */}
      {!inProgress && <BlankQuoteLink onStart={onStartBlank} className="mt-1" />}
    </m.section>
  )
}
