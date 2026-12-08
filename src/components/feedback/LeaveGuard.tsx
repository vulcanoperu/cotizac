import { AnimatePresence, m } from 'motion/react'
import { TriangleAlert } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useBeforeUnload, useBlocker } from 'react-router'
import { Button } from '@/components/ui/Button'
import { SPRING } from '@/components/motion/tokens'

/**
 * Advierte antes de abandonar un formulario con cambios sin guardar.
 * Aparece como aviso fijo al pie (no es un modal que tape la pantalla),
 * con dos opciones claras.
 */
export function LeaveGuard({ when, message = 'Si sales ahora, perderás los cambios que no guardaste.' }: { when: boolean; message?: string }) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => when && currentLocation.pathname !== nextLocation.pathname)
  const stayRef = useRef<HTMLButtonElement>(null)

  useBeforeUnload((e) => {
    if (when) e.preventDefault()
  })

  useEffect(() => {
    if (blocker.state === 'blocked') stayRef.current?.focus()
  }, [blocker.state])

  return (
    <AnimatePresence>
      {blocker.state === 'blocked' && (
        <m.div
          role="alertdialog"
          aria-labelledby="leave-title"
          aria-describedby="leave-desc"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0, transition: SPRING.soft }}
          exit={{ opacity: 0, y: 24, transition: { duration: 0.15 } }}
          className="fixed inset-x-3 bottom-24 z-50 mx-auto max-w-lg rounded-card border border-line bg-surface p-5 shadow-lift md:bottom-8"
        >
          <div className="flex gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-warning-soft text-warning">
              <TriangleAlert className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p id="leave-title" className="text-lg font-bold text-ink">
                ¿Salir sin guardar?
              </p>
              <p id="leave-desc" className="text-ink-2">
                {message}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="danger" size="md" onClick={() => blocker.proceed?.()}>
              Salir sin guardar
            </Button>
            <Button ref={stayRef} variant="primary" size="md" onClick={() => blocker.reset?.()}>
              Seguir editando
            </Button>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
