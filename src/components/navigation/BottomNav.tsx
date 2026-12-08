import { m } from 'motion/react'
import { NavLink } from 'react-router'
import { SPRING } from '@/components/motion/tokens'
import { cn } from '@/utils/cn'
import { NAV_ITEMS } from './nav-items'

/** Barra inferior móvil: 4 destinos, icono + etiqueta siempre visibles. */
export function BottomNav() {
  return (
    <nav aria-label="Principal" className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-md md:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-4 px-2 pt-1.5">
        {NAV_ITEMS.map(({ to, label, Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn('relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl text-[0.8125rem] font-semibold', isActive ? 'text-primary' : 'text-ink-2')
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <m.span layoutId="bottomnav-active" transition={SPRING.snappy} className="absolute inset-x-2 top-1 h-9 rounded-full bg-primary-soft" aria-hidden="true" />
                  )}
                  <Icon className="relative mt-1 size-6" strokeWidth={isActive ? 2.4 : 2} aria-hidden="true" />
                  <span className="relative">{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
