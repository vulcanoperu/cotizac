import { m } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { BackdropWaves } from '@/components/illustrations/BackdropWaves'
import { BrandMark } from '@/components/navigation/BrandMark'
import { cn } from '@/utils/cn'

/** Fondo lavanda con ondas (igual que el acceso). */
export function OnboardingBackdrop({ children }: { children: ReactNode }) {
  return (
    <div className="auth-backdrop relative flex min-h-dvh flex-col overflow-hidden">
      <BackdropWaves />
      <main className="relative flex flex-1 flex-col items-center justify-center overflow-x-clip px-4 py-6 sm:px-6 sm:py-10">{children}</main>
    </div>
  )
}

/** Tarjeta blanca centrada. `wide` para pantallas de dos columnas. */
export function OnboardingCard({ wide, className, children }: { wide?: boolean; className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'w-full rounded-[32px] border border-line bg-surface px-5 py-7 shadow-lift sm:rounded-[40px] sm:px-10 sm:py-10',
        wide ? 'max-w-[64rem] lg:px-14' : 'max-w-[36rem]',
        className,
      )}
    >
      {children}
    </div>
  )
}

/** Logo + "Paso N de 3" + barras de progreso. */
export function StepProgress({ step, total = 3 }: { step: number; total?: number }) {
  return (
    <div className="flex flex-col items-center">
      <BrandMark size="lg" />
      <p className="mt-3 rounded-full bg-primary-soft px-4 py-1 text-[0.9375rem] font-bold text-primary-ink">
        Paso {step} de {total}
      </p>
      <div className="mt-4 flex w-full max-w-xs gap-2" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className="h-2.5 flex-1 overflow-hidden rounded-full bg-primary-soft">
            <m.div
              className="h-full origin-left rounded-full bg-primary"
              initial={false}
              animate={{ scaleX: i < step ? 1 : 0 }}
              transition={{ duration: 0.35 }}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Título del paso. Al cambiar de paso recibe el foco para que los lectores
 * de pantalla anuncien la nueva pantalla.
 */
export function StepTitle({ children, focusOnMount = true, className }: { children: ReactNode; focusOnMount?: boolean; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (focusOnMount) ref.current?.focus({ preventScroll: true })
  }, [focusOnMount])
  return (
    <h1 ref={ref} tabIndex={-1} className={cn('text-[1.875rem] leading-tight font-extrabold tracking-tight text-balance text-ink outline-none sm:text-[2.375rem]', className)}>
      {children}
    </h1>
  )
}
