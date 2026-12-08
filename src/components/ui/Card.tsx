import { m, type HTMLMotionProps } from 'motion/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cardEnter, liftHover, pressTap } from '@/components/motion/tokens'
import { cn } from '@/utils/cn'

export function Card({ className, children, ...rest }: HTMLMotionProps<'div'> & { children?: ReactNode }) {
  return (
    <m.div
      variants={cardEnter}
      className={cn('rounded-card border border-line/70 bg-surface shadow-soft', className)}
      {...rest}
    >
      {children}
    </m.div>
  )
}

const MotionLink = m.create(Link)

/** Tarjeta interactiva navegable: elevación + profundidad al seleccionar (200 ms). */
export function CardLink({ to, className, children, 'aria-label': ariaLabel }: { to: string; className?: string; children: ReactNode; 'aria-label'?: string }) {
  return (
    <MotionLink
      to={to}
      aria-label={ariaLabel}
      variants={cardEnter}
      whileHover={liftHover}
      whileTap={pressTap}
      className={cn(
        'group block rounded-card border border-line/70 bg-surface shadow-soft transition-shadow duration-200 hover:shadow-lift',
        className,
      )}
    >
      {children}
    </MotionLink>
  )
}

export function SectionTitle({ children, action, id }: { children: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h2 id={id} className="text-xl font-bold tracking-tight text-ink sm:text-[1.375rem]">
        {children}
      </h2>
      {action}
    </div>
  )
}
