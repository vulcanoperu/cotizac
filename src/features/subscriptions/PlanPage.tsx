import { m } from 'motion/react'
import { useState } from 'react'
import { CalendarClock, Check, Info, Landmark, Smartphone, X } from 'lucide-react'
import { PlanArt } from '@/components/illustrations/Illustrations'
import { cardEnter, staggerContainer } from '@/components/motion/tokens'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { UsageMeter } from '@/components/ui/UsageMeter'
import { ErrorState } from '@/components/feedback/States'
import { usePlanUsage } from '@/features/settings/hooks'
import { formatMoney } from '@/lib/currency/format'
import { formatDateLong, limaDateKey } from '@/lib/dates'
import type { SubscriptionStatus } from '@/types/domain'
import { cn } from '@/utils/cn'

const STATUS: Record<SubscriptionStatus, { label: string; className: string }> = {
  trial: { label: 'Periodo de prueba', className: 'bg-info-soft text-info-ink' },
  active: { label: 'Activo', className: 'bg-success-soft text-success-ink' },
  expired: { label: 'Vencido', className: 'bg-warning-soft text-warning-ink' },
  suspended: { label: 'Suspendido', className: 'bg-danger-soft text-danger-ink' },
  cancelled: { label: 'Cancelado', className: 'bg-surface-2 text-ink-2' },
}

export default function PlanPage() {
  const { data, isLoading, isError, error, refetch } = usePlanUsage()
  const [now] = useState(() => Date.now())

  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />
  if (isLoading || !data) return <Skeleton className="mx-auto h-[36rem] max-w-3xl rounded-card" />

  const { plan, subscription, plans } = data
  const status = STATUS[subscription.status]
  const daysLeft = Math.ceil((new Date(subscription.expiresAt).getTime() - now) / 86_400_000)

  return (
    <m.div variants={staggerContainer} initial="initial" animate="animate" className="mx-auto max-w-3xl">
      <PageHeader back={{ to: '/configuracion', label: 'Configuración' }} title="Mi plan" />

      <m.section variants={cardEnter} className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#7B68E8] via-[#6854D9] to-[#5240C2] p-6 text-white shadow-lift sm:p-8">
        <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
          <div>
            <span className={cn('inline-flex rounded-full px-3 py-1 text-sm font-bold', status.className)}>{status.label}</span>
            <h2 className="mt-3 text-[2rem] leading-tight font-extrabold">Plan {plan.name}</h2>
            <p className="tabular mt-1 text-lg text-white/90">
              {formatMoney(plan.monthlyPrice, 'PEN')} al mes · {formatMoney(plan.yearlyPrice, 'PEN')} al año
            </p>
            <p className="mt-4 flex items-center gap-2 font-semibold">
              <CalendarClock className="size-5" aria-hidden="true" />
              {daysLeft > 0 ? `Vence el ${formatDateLong(limaDateKey(subscription.expiresAt))} (en ${daysLeft} ${daysLeft === 1 ? 'día' : 'días'})` : `Venció el ${formatDateLong(limaDateKey(subscription.expiresAt))}`}
            </p>
          </div>
          <PlanArt className="mx-auto w-32 sm:w-36" />
        </div>
      </m.section>

      <Card className="mt-4 flex flex-col gap-6 p-5 sm:p-6">
        <h2 className="text-lg font-bold text-ink">Tu consumo</h2>
        <UsageMeter label="Cotizaciones de este mes" used={data.quotesThisMonth} limit={plan.maxQuotesPerMonth} unit="cotizaciones este mes" />
        <UsageMeter label="Clientes" used={data.clients} limit={plan.maxClients} unit="clientes" />
        <UsageMeter label="Productos" used={data.products} limit={plan.maxProducts} unit="productos" />
        <p className="flex items-start gap-2 text-[0.9375rem] text-ink-2">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          El mes se cuenta del día 1 al último día, en hora de Lima. Los borradores no se cuentan, y eliminar una cotización emitida no devuelve su cupo.
        </p>
      </Card>

      <Card className="mt-4 p-5 sm:p-6">
        <h2 className="text-lg font-bold text-ink">¿Cómo renovar?</h2>
        <p className="mt-1 text-ink-2">Por ahora los pagos se verifican de forma manual. Al confirmar tu pago, activamos tu plan.</p>
        <ol className="mt-4 flex flex-col gap-3">
          {[
            { Icon: Smartphone, t: 'Paga con Yape o transferencia bancaria', d: 'Los datos de pago se publicarán antes de iniciar la beta.' },
            { Icon: Landmark, t: 'Envíanos tu constancia', d: 'Indica el nombre de tu negocio.' },
            { Icon: Check, t: 'Activamos tu plan', d: 'Te avisaremos cuando esté listo.' },
          ].map(({ Icon, t, d }, i) => (
            <li key={t} className="flex gap-3 rounded-2xl bg-surface-2 p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary font-bold" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <p className="flex items-center gap-2 font-bold text-ink">
                  <Icon className="size-4 text-primary" aria-hidden="true" />
                  {t}
                </p>
                <p className="text-ink-2">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <section className="mt-8" aria-labelledby="plans-title">
        <h2 id="plans-title" className="text-lg font-bold text-ink">
          Planes
        </h2>
        <p className="mb-3 text-[0.9375rem] text-ink-2 sm:hidden">Desliza para ver los tres planes.</p>
        {/* Uno al lado del otro: en pantallas angostas se desliza de lado; desde tablet, tres columnas. */}
        <ul
          aria-label="Planes disponibles"
          // Con teclado también se puede desplazar la fila en pantallas angostas.
          tabIndex={0}
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto pt-1 pb-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:mt-3 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-1"
        >
          {plans.map((p) => (
            <li key={p.id} className="flex w-[78%] max-w-72 shrink-0 snap-start sm:w-auto sm:max-w-none">
              <Card className={cn('flex w-full flex-col p-5', p.id === plan.id && 'border-primary ring-2 ring-primary/30')}>
                <p className="font-bold text-ink">{p.name}</p>
                <p className="tabular mt-1 text-2xl font-extrabold text-ink">{formatMoney(p.monthlyPrice, 'PEN')}<span className="text-base font-semibold text-ink-2"> /mes</span></p>
                <ul className="mt-3 flex flex-col gap-1.5 text-[0.9375rem] text-ink-2">
                  <li>{p.maxUsers} {p.maxUsers === 1 ? 'usuario' : 'usuarios'}</li>
                  <li>{p.maxClients.toLocaleString('es-PE')} clientes</li>
                  <li>{p.maxProducts.toLocaleString('es-PE')} productos</li>
                  <li>{p.maxQuotesPerMonth.toLocaleString('es-PE')} cotizaciones al mes</li>
                  <li className="flex items-center gap-1.5">
                    {p.features.bulkExport ? <Check className="size-4 text-success" aria-hidden="true" /> : <X className="size-4 text-ink-3" aria-hidden="true" />}
                    Exportación de datos{!p.features.bulkExport && <span className="sr-only"> (no incluida)</span>}
                  </li>
                </ul>
                <p className={cn('mt-4 rounded-xl px-3 py-2 text-center text-sm font-semibold', p.id === plan.id ? 'bg-primary-soft text-primary' : 'bg-surface-2 text-ink-2')}>
                  {p.id === plan.id ? 'Tu plan actual' : p.available ? 'Disponible' : 'Próximamente'}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </m.div>
  )
}
