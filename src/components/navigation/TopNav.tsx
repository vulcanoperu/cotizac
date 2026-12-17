import { m } from 'motion/react'
import { CircleHelp, CreditCard, LogOut, Settings, ShieldCheck } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { SPRING } from '@/components/motion/tokens'
import { useSignOut } from '@/features/auth/hooks'
import { useProfile, useCompany } from '@/features/settings/hooks'
import { cn } from '@/utils/cn'
import { BrandMark } from './BrandMark'
import { NAV_ITEMS } from './nav-items'

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}

/** Menú de perfil: enlaces simples, se cierra con Escape o clic fuera. */
function ProfileMenu() {
  const location = useLocation()
  // El menú queda asociado a la ruta donde se abrió: al navegar se cierra solo.
  const [openAt, setOpenAt] = useState<string | null>(null)
  const open = openAt === location.pathname
  const setOpen = (v: boolean | ((o: boolean) => boolean)) => {
    const next = typeof v === 'function' ? v(open) : v
    setOpenAt(next ? location.pathname : null)
  }
  const menuId = useId()
  const ref = useRef<HTMLDivElement>(null)
  const { data: profile } = useProfile()
  const { data: company } = useCompany()
  const signOut = useSignOut()

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpenAt(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenAt(null)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const name = profile?.fullName ?? ''
  const firstName = name.trim().split(/\s+/)[0] ?? ''
  const itemClass = 'flex min-h-12 items-center gap-3 rounded-xl px-3 font-semibold text-ink hover:bg-surface-2'

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 items-center gap-2.5 rounded-full p-1 hover:bg-surface-2 lg:pr-3"
      >
        <span className="flex size-10 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary-ink">
          {initials(name) || '·'}
        </span>
        <span className="hidden max-w-40 truncate font-semibold text-ink lg:block">{firstName}</span>
        <span className="sr-only">Mi perfil y configuración</span>
      </button>
      {open && (
        <m.div
          id={menuId}
          initial={{ opacity: 0, y: -6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={SPRING.snappy}
          className="absolute top-full right-0 z-40 mt-2 w-64 rounded-[20px] border border-line bg-surface p-2 shadow-lift"
        >
          <div className="px-3 pt-2 pb-3">
            <p className="truncate font-bold text-ink">{name}</p>
            {company && <p className="truncate text-[0.9375rem] text-ink-2">{company.tradeName}</p>}
          </div>
          <div className="mb-1 h-px bg-line" />
          <Link to="/configuracion" className={itemClass}>
            <Settings className="size-5 text-primary" aria-hidden="true" />
            Configuración
          </Link>
          <Link to="/mi-plan" className={itemClass}>
            <CreditCard className="size-5 text-primary" aria-hidden="true" />
            Mi plan
          </Link>
          <Link to="/ayuda" className={itemClass}>
            <CircleHelp className="size-5 text-primary" aria-hidden="true" />
            Ayuda
          </Link>
          {profile?.isAdmin && (
            <Link to="/admin" className={itemClass}>
              <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
              Administración
            </Link>
          )}
          <div className="my-1 h-px bg-line" />
          <button
            type="button"
            className={cn(itemClass, 'w-full text-danger')}
            onClick={() => void signOut()}
          >
            <LogOut className="size-5" aria-hidden="true" />
            Cerrar sesión
          </button>
        </m.div>
      )}
    </div>
  )
}

/**
 * Menú principal: barra blanca de lado a lado. Escritorio: navegación centrada
 * (la sección actual con su icono). Móvil: logo + perfil (el menú va abajo).
 */
export function TopNav() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:h-[4.5rem] sm:px-6">
        <Link to="/" className="rounded-xl" aria-label="Cotiza, ir al inicio">
          <BrandMark variant="line" />
        </Link>
        <nav aria-label="Principal" className="hidden flex-1 md:block">
          <ul className="flex items-center justify-center gap-1">
            {NAV_ITEMS.map(({ to, label, Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    cn(
                      'relative flex h-11 items-center gap-1.5 rounded-xl px-3.5 font-medium transition-colors',
                      isActive ? 'text-primary' : 'text-ink-2 hover:bg-surface-2 hover:text-ink',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <m.span layoutId="topnav-active" transition={SPRING.snappy} className="absolute inset-0 rounded-xl bg-primary-soft" aria-hidden="true" />
                      )}
                      {isActive && <Icon className="relative size-[1.125rem]" aria-hidden="true" />}
                      <span className="relative">{label}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto shrink-0 md:ml-0">
          <ProfileMenu />
        </div>
      </div>
    </header>
  )
}
