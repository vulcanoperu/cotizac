import { m } from 'motion/react'
import { ArrowRight, ChevronDown, FilePlus2, Store } from 'lucide-react'
import { useState } from 'react'
import { ClientsTileArt, ProductsTileArt } from '@/components/illustrations/HomeIllustrations'
import { cardEnter, pressTap, staggerContainer } from '@/components/motion/tokens'
import { CardLink } from '@/components/ui/Card'
import { ButtonLink } from '@/components/ui/Button'
import { isBusinessReady, missingBusinessData } from '@/features/settings/businessData'
import { useCompany, useProfile } from '@/features/settings/hooks'
import { isDraftInProgress, useDraft } from '@/features/quotations/draftStore'
import { useStartQuotation } from '@/features/quotations/useStartQuotation'
import { CURRENCY_SYMBOL, formatAmount } from '@/lib/currency/format'
import { isZeroMoney, toDecimal } from '@/lib/currency/money'
import { PERIOD_LABEL, type PeriodKey } from '@/lib/dates'
import { remembersQuotations, type HomeCounts, type MoneyByCurrency } from '@/services/api'
import { Skeleton } from '@/components/ui/Skeleton'
import { BlankQuoteLink } from './BlankQuoteLink'
import { FirstSteps } from './FirstSteps'
import { useActivity, useHomeCounts } from './hooks'

/** Accesos rápidos para agregar registros (las listas están en el menú). */
const ADD: { to: string; label: string; Art: typeof ClientsTileArt; count: keyof HomeCounts }[] = [
  { to: '/clientes/nuevo', label: 'Cliente', Art: ClientsTileArt, count: 'clients' },
  { to: '/productos/nuevo', label: 'Producto', Art: ProductsTileArt, count: 'products' },
]

const PERIODS: PeriodKey[] = ['this-month', 'last-month', 'this-year', 'last-year']

/** Resumen: sin ".00" si el importe es entero (S/ 2,450); con céntimos si los tiene (S/ 2,450.50). */
const summaryMoney = (amount: string, currency: 'PEN' | 'USD') =>
  `${CURRENCY_SYMBOL[currency]} ${formatAmount(amount, toDecimal(amount).isInteger() ? 0 : 2)}`

/** Importe por moneda: soles y dólares nunca se suman (una línea por moneda). */
function Amount({ value, className }: { value: MoneyByCurrency; className: string }) {
  const lines = [!isZeroMoney(value.PEN) && summaryMoney(value.PEN, 'PEN'), !isZeroMoney(value.USD) && summaryMoney(value.USD, 'USD')].filter(Boolean) as string[]
  return (
    <>
      {(lines.length ? lines : [summaryMoney('0', 'PEN')]).map((l) => (
        <span key={l} className={`tabular block text-lg font-bold sm:text-2xl ${className}`}>
          {l}
        </span>
      ))}
    </>
  )
}

/** Mi actividad comercial: lo cotizado, lo aceptado y lo que espera respuesta en el período. */
function ActivitySummary() {
  const [period, setPeriod] = useState<PeriodKey>('this-month')
  const { data, isLoading, isFetching } = useActivity(period)

  return (
    <m.section variants={cardEnter} aria-labelledby="activity-title" className="mt-8 w-full max-w-3xl border-t border-line pt-5 text-left sm:mt-7">
      <div className="flex items-center justify-between gap-3">
        <h2 id="activity-title" className="font-bold text-ink">
          Mi actividad comercial
        </h2>
        <label className="relative">
          <span className="sr-only">Período</span>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as PeriodKey)}
            className="h-11 appearance-none rounded-xl border border-line-strong bg-surface pr-9 pl-3.5 text-sm font-semibold text-primary shadow-hair hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {PERIODS.map((p) => (
              <option key={p} value={p}>
                {PERIOD_LABEL[p]}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-primary" aria-hidden="true" />
        </label>
      </div>

      <dl aria-live="polite" aria-busy={isFetching || undefined} className={`mt-4 grid grid-cols-3 gap-2 text-center transition-opacity sm:mt-6 ${isFetching && !isLoading ? 'opacity-70' : ''}`}>
        {[
          { label: 'Total cotizado', value: data && <Amount value={data.quoted} className="text-ink" /> },
          { label: 'Total aceptado', value: data && <Amount value={data.accepted} className="text-success" /> },
          { label: 'Por responder', value: data && <span className="tabular block text-xl font-bold text-ink sm:text-2xl">{data.pending}</span> },
        ].map(({ label, value }) => (
          <div key={label} className="flex min-w-0 flex-col items-center gap-1">
            <dt className="text-sm text-ink-2 sm:text-base">{label}</dt>
            <dd>{value ?? <Skeleton className="mt-1 h-7 w-20 rounded-lg sm:w-28" />}</dd>
          </div>
        ))}
      </dl>
    </m.section>
  )
}

const LIST = new Intl.ListFormat('es', { type: 'conjunction' })

/** Aviso mientras falten datos en la cabecera de las cotizaciones. */
function BusinessNotice({ missing }: { missing: string[] }) {
  return (
    <m.section
      variants={cardEnter}
      aria-labelledby="business-notice-title"
      className="mt-6 flex w-full max-w-3xl flex-col gap-4 rounded-2xl bg-warning-soft p-4 text-left text-warning-ink sm:flex-row sm:items-center sm:p-5"
    >
      <div className="flex min-w-0 flex-1 gap-3">
        <Store className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
        <div>
          <h2 id="business-notice-title" className="font-bold">
            Completa los datos de tu negocio
          </h2>
          <p>Van en la cabecera de todas tus cotizaciones y los llenas una sola vez. Falta: {LIST.format(missing)}.</p>
        </div>
      </div>
      <ButtonLink to="/configuracion/negocio?volver=/" variant="secondary" size="md" className="shrink-0">
        Completar datos
      </ButtonLink>
    </m.section>
  )
}

/**
 * Inicio: saludo, acción principal, accesos para agregar y actividad comercial del período.
 * Mientras el negocio no tiene ninguna cotización, en su lugar se muestra la guía de primeros pasos.
 */
export default function HomePage() {
  const { data: profile } = useProfile()
  const draft = useDraft((s) => s.draft)
  const start = useStartQuotation()
  const inProgress = isDraftInProgress(draft)
  const firstName = profile?.fullName.trim().split(/\s+/)[0] ?? ''
  const { data: counts, isLoading: countsLoading } = useHomeCounts()
  const { data: company, isLoading: companyLoading } = useCompany()
  const businessReady = !company || isBusinessReady(company)
  const guide = counts?.quotations === 0
  // Aún no se sabe si es su primera vez: se espera un instante para no mostrar un inicio y cambiarlo por otro.
  const undecided = (countsLoading && !remembersQuotations()) || (guide && companyLoading)

  return (
    <m.section variants={staggerContainer} initial="initial" animate="animate" aria-labelledby="home-title" className="flex flex-col items-center pt-2 text-center sm:pt-8">
      <m.h1 variants={cardEnter} id="home-title" className="text-[1.75rem] leading-tight font-bold tracking-tight text-ink sm:text-[2rem]">
        Hola{firstName && `, ${firstName}`}
      </m.h1>
      {!guide && !undecided && (
        <m.p variants={cardEnter} className="mt-2 text-lg text-ink-2">
          ¿Qué quieres hacer hoy?
        </m.p>
      )}

      {undecided ? (
        <div role="status" className="mt-8 grid w-full max-w-3xl grid-cols-1 gap-3">
          <span className="sr-only">Cargando tu inicio…</span>
          <Skeleton className="h-16 w-full rounded-full" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
      ) : guide ? (
        <FirstSteps businessName={company?.tradeName} businessReady={businessReady} counts={counts} inProgress={inProgress} onStart={() => void start({ fresh: !inProgress })} onStartBlank={() => void start({ blank: true })} />
      ) : (
        <>
          <m.div variants={cardEnter} className="mt-8 w-full max-w-lg sm:mt-9">
            <m.button
              type="button"
              whileTap={pressTap}
              onClick={() => void start({ fresh: !inProgress })}
              className="group flex h-16 w-full items-center justify-center gap-3 rounded-full bg-primary px-6 text-on-primary shadow-[0_10px_24px_-12px_color-mix(in_oklab,var(--c-primary)_70%,transparent)] hover:bg-primary-strong"
            >
              <FilePlus2 className="size-6 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-xl leading-tight font-bold">{inProgress ? 'Continuar cotización' : 'Crear cotización'}</span>
              <ArrowRight className="size-5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
            </m.button>
          </m.div>

          {!inProgress && <BlankQuoteLink onStart={() => void start({ blank: true })} className="mt-2" />}

          {inProgress && (
            <m.p variants={cardEnter} className="mt-1 text-sm text-ink-2">
              Tienes una cotización pendiente.{' '}
              <button
                type="button"
                onClick={() => void start({ fresh: true })}
                className="inline-flex min-h-11 items-center rounded-md font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Empezar una nueva
              </button>
            </m.p>
          )}

          <m.p variants={cardEnter} className={`text-ink-2 ${inProgress ? 'mt-5 sm:mt-7' : 'mt-5 sm:mt-7'}`}>
            O puedes agregar:
          </m.p>
          <nav aria-label="Agregar" className="mt-3 w-full max-w-3xl">
            <m.ul variants={staggerContainer} className="grid grid-cols-2 gap-3 sm:gap-4">
              {ADD.map(({ to, label, Art, count }) => (
                <li key={to}>
                  <CardLink to={to} className="flex h-full flex-col items-center gap-1 rounded-2xl px-2 py-4 sm:py-5">
                    <span className="mb-1 w-14 transition-transform duration-200 group-hover:-rotate-3 sm:w-[4.5rem]">
                      <Art />
                    </span>
                    <span className="text-lg font-bold text-ink">
                      <span className="sr-only">Agregar </span>
                      {label}
                    </span>
                    {counts ? (
                      <span className="tabular text-sm text-ink-2">
                        {counts[count]} {counts[count] === 1 ? 'registrado' : 'registrados'}
                      </span>
                    ) : (
                      countsLoading && <Skeleton className="h-5 w-24 rounded-full" />
                    )}
                  </CardLink>
                </li>
              ))}
            </m.ul>
          </nav>

          {company && !businessReady && <BusinessNotice missing={missingBusinessData(company)} />}

          <ActivitySummary />
        </>
      )}
    </m.section>
  )
}
