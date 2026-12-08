import { m } from 'motion/react'
import type { ReactNode } from 'react'
import { BackdropWaves } from '@/components/illustrations/BackdropWaves'
import { pageVariants } from '@/components/motion/tokens'
import { BrandMark } from '@/components/navigation/BrandMark'
import { LegalLinks } from '@/features/legal/LegalLayout'

interface AuthShellProps {
  /** Ilustración que "asoma" sobre la tarjeta */
  art: ReactNode
  title: string
  subtitle?: ReactNode
  children: ReactNode
  /** Contenido opcional debajo de la tarjeta */
  below?: ReactNode
}

/** Marco de las pantallas de acceso: tarjeta centrada con ilustración clay superior. */
export function AuthShell({ art, title, subtitle, children, below }: AuthShellProps) {
  return (
    <div className="auth-backdrop relative flex min-h-dvh flex-col overflow-hidden">
      <BackdropWaves />
      <m.main
        variants={pageVariants}
        initial="initial"
        animate="animate"
        className="relative flex flex-1 flex-col items-center justify-center px-4 pt-4 pb-6 sm:px-6 sm:pt-6"
      >
        <div className="w-full max-w-[30rem]">
          <div className="relative z-10 mx-auto -mb-11 w-36 sm:-mb-12 sm:w-44">{art}</div>
          <section className="rounded-[28px] border border-line bg-surface px-5 pt-12 pb-6 shadow-lift sm:rounded-[36px] sm:px-10 sm:pt-14 sm:pb-8">
            <div className="flex flex-col items-center text-center">
              <BrandMark />
              <h1 className="mt-3 text-[1.5rem] leading-tight font-extrabold tracking-tight text-balance text-ink sm:text-[1.75rem]">{title}</h1>
              {subtitle && <p className="mt-1.5 text-pretty text-ink-2">{subtitle}</p>}
            </div>
            <div className="mt-6">{children}</div>
          </section>
          {below}
          <LegalLinks className="mt-4" />
        </div>
      </m.main>
    </div>
  )
}
