import { AnimatePresence, m } from 'motion/react'
import { Ban, BadgeCheck, CalendarPlus, Check, CircleCheck, History, Receipt, RotateCcw, ShieldCheck, TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { DecimalField } from '@/components/forms/DecimalField'
import { TextArea, TextField } from '@/components/forms/Field'
import { Segmented } from '@/components/forms/Segmented'
import { cardEnter, listItem, staggerContainer } from '@/components/motion/tokens'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Disclosure } from '@/components/ui/Disclosure'
import { ListSkeleton, Skeleton } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/feedback/States'
import { formatMoney } from '@/lib/currency/format'
import { formatDateLong, formatDateShort, limaDateKey } from '@/lib/dates'
import { toUserError } from '@/lib/errors'
import { formatPhone } from '@/lib/validation/peru'
import { toast } from '@/stores/toasts'
import type { AdminAccountDetail, PaymentMethod, Plan } from '@/types/domain'
import { AccountStatusBadge } from './AccountStatusBadge'
import { NotAdmin } from './NotAdmin'
import { useAddDays, useAdminAccount, useGrantPlan, useIsAdmin, usePlans, useSetSuspended } from './hooks'
import { DURATIONS, METHOD_LABEL, PAYMENT_METHODS, accountName, activityText, durationLabel, periodText, suggestedAmount } from './labels'

const dateLong = (iso: string) => formatDateLong(limaDateKey(iso))

/** Hasta cuándo quedará el plan: se suma al período pagado vigente; si no hay uno, desde hoy. */
function projectedEnd(a: AdminAccountDetail, months: number, now: number): Date {
  const base = a.status === 'active' && new Date(a.periodEnd).getTime() > now ? new Date(a.periodEnd) : new Date(now)
  const end = new Date(base)
  end.setMonth(end.getMonth() + months)
  return end
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm font-semibold text-ink-2">{label}</dt>
      <dd className="break-words text-ink">{children}</dd>
    </div>
  )
}

function GrantPlanCard({ a, plans, now }: { a: AdminAccountDetail; plans: Plan[]; now: number }) {
  const grant = useGrantPlan()
  const [planCode, setPlanCode] = useState<Plan['id']>(a.planCode)
  const [months, setMonths] = useState<number>(1)
  // Monto: el sugerido por plan y duración, salvo que el administrador lo cambie.
  const [amountEdited, setAmountEdited] = useState<string | null>(null)
  const [method, setMethod] = useState<PaymentMethod>('yape')
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [showErrors, setShowErrors] = useState(false)

  const plan = plans.find((p) => p.id === planCode) ?? plans[0]!
  const amount = amountEdited ?? suggestedAmount(plan, months)
  const amountError = showErrors && amount.trim() === '' ? 'Escribe el monto cobrado (0 si es una cortesía).' : undefined
  const end = projectedEnd(a, months, now)

  const reset = () => {
    setAmountEdited(null)
    setReference('')
    setNote('')
    setConfirming(false)
    setShowErrors(false)
  }

  const onReview = () => {
    if (amount.trim() === '') {
      setShowErrors(true)
      return
    }
    setConfirming(true)
  }

  const onConfirm = async () => {
    try {
      const saved = await grant.mutateAsync({ companyId: a.companyId, planCode, months, amount, method, reference, note })
      toast.success('Plan activado', `${accountName(saved)}: plan ${plan.name} hasta el ${dateLong(saved.periodEnd)}.`)
      reset()
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
      setConfirming(false)
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <section aria-labelledby="grant-title">
        <h2 id="grant-title" className="flex items-center gap-2 text-lg font-bold text-ink">
          <BadgeCheck className="size-5 text-primary" aria-hidden="true" />
          Activar plan pagado
        </h2>
        <p className="mt-1 text-ink-2">Cuando el cliente te pague, registra el pago aquí y su plan se activa al instante.</p>

        <div className="mt-5 flex flex-col gap-5">
          <Segmented
            label="Plan"
            wrapOnMobile
            value={planCode}
            onChange={(v) => {
              setPlanCode(v)
              setConfirming(false)
            }}
            options={plans.map((p) => ({ value: p.id, label: p.name }))}
            hint={`${formatMoney(plan.monthlyPrice, 'PEN')} al mes · ${formatMoney(plan.yearlyPrice, 'PEN')} al año · ${plan.maxClients.toLocaleString('es-PE')} clientes · ${plan.maxQuotesPerMonth.toLocaleString('es-PE')} cotizaciones al mes`}
          />
          <Segmented
            label="Duración"
            wrapOnMobile
            value={String(months)}
            onChange={(v) => {
              setMonths(Number(v))
              setConfirming(false)
            }}
            options={DURATIONS.map((d) => ({ value: String(d), label: durationLabel(d) }))}
          />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <DecimalField
              label="Monto cobrado"
              prefix="S/"
              value={amount}
              onChange={(v) => {
                setAmountEdited(v)
                setConfirming(false)
              }}
              hint={amountEdited === null ? 'Precio del plan. Puedes cambiarlo (0 si es una cortesía).' : undefined}
              error={amountError}
            />
            <TextField label="N.° de operación" optional value={reference} maxLength={80} onChange={(e) => setReference(e.target.value)} placeholder="Ej.: 12345678" />
          </div>
          <Segmented label="¿Cómo pagó?" wrapOnMobile value={method} onChange={(v) => setMethod(v)} options={PAYMENT_METHODS} />
          <Disclosure label="Más opciones" description="Una nota interna sobre este pago">
            <TextArea label="Nota" optional value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Ej.: pagó también el mes de diciembre" />
          </Disclosure>

          <p className="flex items-start gap-2 rounded-2xl bg-primary-softer p-4 text-ink">
            <CalendarPlus className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              Quedará en el plan <strong>{plan.name}</strong> hasta el <strong>{dateLong(end.toISOString())}</strong>
              {a.status === 'active' && new Date(a.periodEnd).getTime() > now ? ' (se suma a lo que ya tenía pagado).' : '.'}
            </span>
          </p>

          <AnimatePresence initial={false} mode="wait">
            {confirming ? (
              <m.div
                key="confirm"
                variants={listItem}
                initial="initial"
                animate="animate"
                exit="exit"
                role="group"
                aria-label="Confirmar activación del plan"
                className="rounded-2xl border-2 border-primary/40 bg-surface p-4"
              >
                <p className="font-bold text-ink">¿Activar el plan {plan.name} para {accountName(a)}?</p>
                <ul className="mt-2 flex list-disc flex-col gap-1 pl-6 text-[0.9375rem] text-ink-2">
                  <li>
                    {durationLabel(months)}, hasta el {dateLong(end.toISOString())}.
                  </li>
                  <li>
                    Pago: {formatMoney(amount || '0', 'PEN')} por {METHOD_LABEL[method]}
                    {reference.trim() ? ` (operación ${reference.trim()})` : ''}.
                  </li>
                </ul>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row-reverse">
                  <Button size="md" loading={grant.isPending} icon={<Check className="size-5" aria-hidden="true" />} onClick={() => void onConfirm()} className="sm:flex-1">
                    Sí, activar
                  </Button>
                  <Button variant="ghost" size="md" icon={<X className="size-5" aria-hidden="true" />} onClick={() => setConfirming(false)} className="sm:flex-1">
                    Cancelar
                  </Button>
                </div>
              </m.div>
            ) : (
              <m.div key="review" variants={listItem} initial="initial" animate="animate" exit="exit">
                <Button block icon={<BadgeCheck className="size-5" aria-hidden="true" />} onClick={onReview}>
                  Activar plan
                </Button>
              </m.div>
            )}
          </AnimatePresence>
        </div>
      </section>
    </Card>
  )
}

function AddDaysCard({ a }: { a: AdminAccountDetail }) {
  const add = useAddDays()
  const [days, setDays] = useState('15')
  const onAdd = async () => {
    try {
      const saved = await add.mutateAsync({ companyId: a.companyId, days: Number(days) })
      toast.success(`Regalaste ${days} días`, `Ahora vence el ${dateLong(saved.periodEnd)}.`)
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  }
  return (
    <Card className="p-5 sm:p-6">
      <section aria-labelledby="days-title">
        <h2 id="days-title" className="flex items-center gap-2 text-lg font-bold text-ink">
          <CalendarPlus className="size-5 text-primary" aria-hidden="true" />
          Regalar días
        </h2>
        <p className="mt-1 text-ink-2">Alarga su período sin registrar un pago, por ejemplo para darle más tiempo de prueba.</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <Segmented
            label="Días"
            className="sm:flex-1"
            value={days}
            onChange={setDays}
            options={['7', '15', '30'].map((d) => ({ value: d, label: `${d} días` }))}
          />
          <Button variant="secondary" size="md" loading={add.isPending} disabled={a.status === 'suspended'} onClick={() => void onAdd()} className="sm:w-auto">
            Regalar {days} días
          </Button>
        </div>
        {a.status === 'suspended' && <p className="mt-2 text-[0.9375rem] text-ink-2">Reactiva la cuenta para regalarle días.</p>}
      </section>
    </Card>
  )
}

function SuspendCard({ a }: { a: AdminAccountDetail }) {
  const setSuspended = useSetSuspended()
  const [confirming, setConfirming] = useState(false)
  const suspended = a.status === 'suspended'

  const onConfirm = async () => {
    try {
      await setSuspended.mutateAsync({ companyId: a.companyId, suspended: !suspended })
      toast.success(suspended ? 'Cuenta reactivada' : 'Cuenta suspendida', suspended ? 'Ya puede volver a trabajar.' : 'Sus datos se conservan.', { sound: null })
      setConfirming(false)
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
      setConfirming(false)
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <section aria-labelledby="suspend-title">
        <h2 id="suspend-title" className="flex items-center gap-2 text-lg font-bold text-ink">
          {suspended ? <RotateCcw className="size-5 text-primary" aria-hidden="true" /> : <Ban className="size-5 text-danger" aria-hidden="true" />}
          {suspended ? 'Cuenta suspendida' : 'Suspender cuenta'}
        </h2>
        <p className="mt-1 text-ink-2">
          {suspended
            ? 'No puede crear ni modificar nada, pero puede ver y descargar su información. Al reactivarla vuelve a su estado anterior.'
            : 'Úsalo ante un abuso o un pago rechazado. No podrá crear ni modificar nada, pero conserva sus datos y puede verlos.'}
        </p>
        <AnimatePresence initial={false} mode="wait">
          {confirming ? (
            <m.div
              key="confirm"
              variants={listItem}
              initial="initial"
              animate="animate"
              exit="exit"
              role="group"
              aria-label={suspended ? 'Confirmar reactivación' : 'Confirmar suspensión'}
              className={`mt-4 rounded-2xl border-2 bg-surface p-4 ${suspended ? 'border-primary/40' : 'border-danger/40'}`}
            >
              <p className="flex items-start gap-2 font-bold text-ink">
                <TriangleAlert className={`mt-0.5 size-5 shrink-0 ${suspended ? 'text-primary' : 'text-danger'}`} aria-hidden="true" />
                {suspended ? `¿Reactivar a ${accountName(a)}?` : `¿Suspender a ${accountName(a)}?`}
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row-reverse">
                <Button
                  variant={suspended ? 'primary' : 'danger'}
                  size="md"
                  loading={setSuspended.isPending}
                  icon={suspended ? <CircleCheck className="size-5" aria-hidden="true" /> : <Ban className="size-5" aria-hidden="true" />}
                  onClick={() => void onConfirm()}
                  className="sm:flex-1"
                >
                  {suspended ? 'Sí, reactivar' : 'Sí, suspender'}
                </Button>
                <Button variant="ghost" size="md" icon={<X className="size-5" aria-hidden="true" />} onClick={() => setConfirming(false)} className="sm:flex-1">
                  Cancelar
                </Button>
              </div>
            </m.div>
          ) : (
            <m.div key="ask" variants={listItem} initial="initial" animate="animate" exit="exit" className="mt-4">
              <Button
                variant={suspended ? 'secondary' : 'danger'}
                size="md"
                icon={suspended ? <RotateCcw className="size-5" aria-hidden="true" /> : <Ban className="size-5" aria-hidden="true" />}
                onClick={() => setConfirming(true)}
              >
                {suspended ? 'Reactivar cuenta' : 'Suspender cuenta'}
              </Button>
            </m.div>
          )}
        </AnimatePresence>
      </section>
    </Card>
  )
}

export default function AdminAccountPage() {
  const { id } = useParams()
  const isAdmin = useIsAdmin()
  const { data: a, isLoading, isError, error, refetch } = useAdminAccount(id, isAdmin === true)
  const { data: plans } = usePlans()
  const [now] = useState(() => Date.now())

  if (isAdmin === false) return <NotAdmin />
  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />
  if (isAdmin === undefined || isLoading || !a || !plans) {
    return (
      <div className="flex flex-col gap-6" role="status" aria-label="Cargando cuenta">
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-48 rounded-card" />
        <ListSkeleton rows={3} />
      </div>
    )
  }

  const planName = (code: string) => plans.find((p) => p.id === code)?.name ?? code
  const plan = plans.find((p) => p.id === a.planCode)

  return (
    <m.div variants={staggerContainer} initial="initial" animate="animate">
      <PageHeader
        back={{ to: '/admin', label: 'Administración' }}
        title={accountName(a)}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <AccountStatusBadge status={a.status} />
            <span className="rounded-chip bg-surface-2 px-3 py-1 text-sm font-semibold text-ink-2">Plan {a.planName}</span>
            <span className="text-ink-2">{a.status === 'suspended' ? 'Suspendida' : periodText(a.periodEnd, now)}</span>
          </span>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-bold text-ink">Datos de la cuenta</h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Info label="Dueño">{a.ownerName || '—'}</Info>
            <Info label="Correo">{a.ownerEmail}</Info>
            <Info label="Negocio">{a.tradeName || 'Aún no lo configuró'}</Info>
            <Info label="RUC">{a.ruc || '—'}</Info>
            <Info label="Teléfono">{a.phone ? formatPhone(a.phone) : '—'}</Info>
            <Info label="Se registró">{dateLong(a.createdAt)}</Info>
            <Info label="Último ingreso">{a.lastSignInAt ? dateLong(a.lastSignInAt) : '—'}</Info>
            <Info label="Configuración inicial">{a.onboarded ? 'Terminada' : 'Pendiente'}</Info>
          </dl>
          {a.members.length > 1 && (
            <p className="mt-4 text-[0.9375rem] text-ink-2">
              {a.members.length} personas en este negocio: {a.members.map((x) => x.name || x.email).join(', ')}.
            </p>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-bold text-ink">Uso</h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Info label="Clientes">
              <span className="tabular">
                {a.clients}
                {plan ? ` de ${plan.maxClients.toLocaleString('es-PE')}` : ''}
              </span>
            </Info>
            <Info label="Productos">
              <span className="tabular">
                {a.products}
                {plan ? ` de ${plan.maxProducts.toLocaleString('es-PE')}` : ''}
              </span>
            </Info>
            <Info label="Cotizaciones este mes">
              <span className="tabular">
                {a.quotesThisMonth}
                {plan ? ` de ${plan.maxQuotesPerMonth.toLocaleString('es-PE')}` : ''}
              </span>
            </Info>
            <Info label="Cotizaciones emitidas">
              <span className="tabular">{a.quotations}</span>
            </Info>
          </dl>
        </Card>
      </div>

      <m.div variants={cardEnter} className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* key: al cambiar de cuenta, el formulario empieza de cero */}
        <GrantPlanCard key={a.companyId} a={a} plans={plans} now={now} />
        <div className="flex flex-col gap-4">
          <AddDaysCard a={a} />
          <SuspendCard a={a} />
        </div>
      </m.div>

      <section className="mt-10" aria-labelledby="payments-title">
        <h2 id="payments-title" className="mb-3 flex items-center gap-2 text-lg font-bold text-ink">
          <Receipt className="size-5 text-primary" aria-hidden="true" />
          Pagos
        </h2>
        {a.payments.length === 0 ? (
          <p className="rounded-card border border-line bg-surface p-5 text-ink-2">Aún no tiene pagos registrados.</p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {a.payments.map((p) => (
              <li key={p.id} className="grid grid-cols-1 gap-1 rounded-[20px] border border-line/80 bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0">
                  <p className="font-bold text-ink">
                    Plan {planName(p.planCode)} · {durationLabel(p.months)}
                  </p>
                  <p className="text-[0.9375rem] text-ink-2">
                    {formatDateShort(limaDateKey(p.createdAt))} · {METHOD_LABEL[p.method]}
                    {p.reference ? ` · Operación ${p.reference}` : ''}
                    {p.recordedBy ? ` · Registró ${p.recordedBy}` : ''}
                  </p>
                  {p.note && <p className="mt-1 text-[0.9375rem] text-ink-2">{p.note}</p>}
                </div>
                <p className="tabular text-lg font-extrabold text-ink sm:text-right">{formatMoney(p.amount, p.currency)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10" aria-labelledby="activity-title">
        <h2 id="activity-title" className="mb-3 flex items-center gap-2 text-lg font-bold text-ink">
          <History className="size-5 text-primary" aria-hidden="true" />
          Historial de cambios
        </h2>
        {a.activity.length === 0 ? (
          <p className="rounded-card border border-line bg-surface p-5 text-ink-2">Ningún administrador cambió esta cuenta todavía.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {a.activity.map((x) => (
              <li key={x.id} className="flex items-start gap-3 rounded-2xl bg-surface-2 p-4">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-ink">{activityText(x, planName)}</p>
                  <p className="text-[0.9375rem] text-ink-2">
                    {formatDateShort(limaDateKey(x.createdAt))}
                    {x.adminName ? ` · ${x.adminName}` : ''}
                    {x.details.note ? ` · ${x.details.note}` : ''}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </m.div>
  )
}
