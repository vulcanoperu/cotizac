import { AnimatePresence, m } from 'motion/react'
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react'
import { SPRING } from '@/components/motion/tokens'
import { useToasts } from '@/stores/toasts'
import { cn } from '@/utils/cn'

const ICON = { success: CircleCheck, error: CircleAlert, info: Info }
const TONE = {
  success: 'text-success bg-success-soft',
  error: 'text-danger bg-danger-soft',
  info: 'text-primary bg-primary-soft',
}

/** Notificaciones no intrusivas. Región aria-live para lectores de pantalla. */
export function Toaster() {
  const { toasts, dismiss } = useToasts()
  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 md:top-24 md:right-6 md:bottom-auto md:left-auto md:items-end"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const Icon = ICON[t.tone]
          return (
            <m.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: SPRING.soft }}
              exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
              role={t.tone === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-[20px] border border-line bg-surface p-4 shadow-lift"
            >
              <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-2xl', TONE[t.tone])}>
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="font-bold text-ink">{t.title}</p>
                {t.message && <p className="text-[0.9375rem] text-ink-2">{t.message}</p>}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="-m-1 flex size-11 shrink-0 items-center justify-center rounded-xl text-ink-2 hover:bg-surface-2"
                aria-label="Cerrar aviso"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </m.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
