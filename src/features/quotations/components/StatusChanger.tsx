import { m } from 'motion/react'
import { pressTap } from '@/components/motion/tokens'
import { STATUS_META } from '@/components/ui/status-meta'
import { toUserError } from '@/lib/errors'
import { toast } from '@/stores/toasts'
import type { QuotationStatus } from '@/types/domain'
import { cn } from '@/utils/cn'
import { useChangeStatus } from '../hooks'

const OPTIONS: QuotationStatus[] = ['sent', 'accepted', 'rejected', 'expired']
const HELP: Partial<Record<QuotationStatus, string>> = {
  sent: 'Ya se la mandé',
  accepted: 'El cliente dijo que sí',
  rejected: 'El cliente dijo que no',
  expired: 'Pasó la fecha de vigencia',
}

/** Cambio de estado explícito (el sistema nunca lo cambia por su cuenta). */
export function StatusChanger({ id, status }: { id: string; status: QuotationStatus }) {
  const change = useChangeStatus()
  const set = async (s: QuotationStatus) => {
    if (s === status) return
    try {
      await change.mutateAsync({ id, status: s })
      toast.success('Estado actualizado', `Ahora figura como “${STATUS_META[s].label}”.`)
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  }
  return (
    <fieldset disabled={change.isPending}>
      <legend className="text-lg font-bold text-ink">¿Qué pasó con esta cotización?</legend>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {OPTIONS.map((s) => {
          const meta = STATUS_META[s]
          const active = s === status
          return (
            <m.button
              key={s}
              type="button"
              whileTap={pressTap}
              aria-pressed={active}
              onClick={() => void set(s)}
              className={cn(
                'flex min-h-16 flex-col items-start justify-center gap-0.5 rounded-[18px] border-2 px-3.5 py-2.5 text-left transition-colors',
                active ? cn(meta.className, 'border-current ring-0') : 'border-line bg-surface hover:border-line-strong',
              )}
            >
              <span className={cn('flex items-center gap-1.5 font-bold', active ? '' : 'text-ink')}>
                <meta.Icon className="size-4.5" aria-hidden="true" />
                {meta.label}
              </span>
              <span className={cn('text-sm', active ? 'opacity-90' : 'text-ink-2')}>{HELP[s]}</span>
            </m.button>
          )
        })}
      </div>
    </fieldset>
  )
}
