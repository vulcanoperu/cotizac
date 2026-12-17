import { Ban, BadgeCheck, CircleSlash, Clock3, Hourglass } from 'lucide-react'
import { toDecimal } from '@/lib/currency/money'
import { formatDateLong, limaDateKey } from '@/lib/dates'
import type { AccountStatus, AdminActivity, PaymentMethod, Plan } from '@/types/domain'

/** Estados de una cuenta: icono + texto + color (nunca solo color). */
export const ACCOUNT_STATUS: Record<AccountStatus, { label: string; className: string; Icon: typeof Ban }> = {
  trial: { label: 'En prueba', className: 'bg-info-soft text-info-ink ring-info/25', Icon: Hourglass },
  active: { label: 'Pagado', className: 'bg-success-soft text-success-ink ring-success/25', Icon: BadgeCheck },
  expired: { label: 'Vencido', className: 'bg-warning-soft text-warning-ink ring-warning/30', Icon: Clock3 },
  suspended: { label: 'Suspendido', className: 'bg-danger-soft text-danger-ink ring-danger/25', Icon: Ban },
  cancelled: { label: 'Cancelado', className: 'bg-surface-2 text-ink-2 ring-line-strong', Icon: CircleSlash },
}

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'yape', label: 'Yape' },
  { value: 'plin', label: 'Plin' },
  { value: 'transfer', label: 'Transferencia' },
  { value: 'cash', label: 'Efectivo' },
  { value: 'other', label: 'Otro' },
]

export const METHOD_LABEL = Object.fromEntries(PAYMENT_METHODS.map((m) => [m.value, m.label])) as Record<PaymentMethod, string>

export const DURATIONS = [1, 3, 6, 12] as const

export const durationLabel = (months: number) => (months === 12 ? '1 año' : months === 1 ? '1 mes' : `${months} meses`)

/** Precio sugerido: el anual si son 12 meses; si no, el mensual por la cantidad de meses. */
export function suggestedAmount(plan: Plan, months: number): string {
  return months === 12 ? toDecimal(plan.yearlyPrice).toFixed(2) : toDecimal(plan.monthlyPrice).times(months).toFixed(2)
}

/** Nombre visible de una cuenta: el negocio, o el dueño si aún no lo configuró. */
export const accountName = (a: { tradeName: string; ownerName: string; ownerEmail: string }) => a.tradeName.trim() || a.ownerName.trim() || a.ownerEmail

/** "Vence el 8 de enero de 2027 (en 30 días)" · "Venció el …" */
export function periodText(periodEnd: string, now: number): string {
  const days = Math.ceil((new Date(periodEnd).getTime() - now) / 86_400_000)
  const date = formatDateLong(limaDateKey(periodEnd))
  return days > 0 ? `Vence el ${date} (en ${days} ${days === 1 ? 'día' : 'días'})` : `Venció el ${date}`
}

/** Texto de una acción del historial. */
export function activityText(a: AdminActivity, planName: (code: string) => string): string {
  switch (a.action) {
    case 'grant_plan':
      return `Activó el plan ${planName(a.details.planCode ?? '')} por ${durationLabel(a.details.months ?? 1)}`
    case 'add_days':
      return `Regaló ${a.details.days} ${a.details.days === 1 ? 'día' : 'días'}`
    case 'suspend':
      return 'Suspendió la cuenta'
    case 'reactivate':
      return 'Reactivó la cuenta'
  }
}
