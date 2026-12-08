import { AnimatePresence, m, useIsPresent, type Variants } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Navigate, useLocation, useOutlet } from 'react-router'
import { ErrorState } from '@/components/feedback/States'
import { BackdropWaves } from '@/components/illustrations/BackdropWaves'
import { page3dVariants, pageFlatVariants, type PageTurn } from '@/components/motion/tokens'
import { AppFooter } from '@/components/navigation/AppFooter'
import { BottomNav } from '@/components/navigation/BottomNav'
import { NAV_ITEMS } from '@/components/navigation/nav-items'
import { TopNav } from '@/components/navigation/TopNav'
import { useProfile } from '@/features/settings/hooks'
import { playSound } from '@/lib/sound'
import { prefersReducedMotion, usePreferences } from '@/stores/preferences'
import { useSession } from '@/stores/session'
import { useIdlePreload } from '../preload'
import { RouteLoading } from '../routes/RouteStates'

/** Agrupa rutas que comparten transición (los pasos del asistente animan por su cuenta). */
function transitionKey(pathname: string) {
  if (pathname.startsWith('/cotizaciones/nueva')) return '/cotizaciones/nueva'
  return pathname
}

/** El asistente de cotización ocupa la pantalla con su propia barra fija: sin pie de página. */
const isFocusedFlow = (pathname: string) => pathname.startsWith('/cotizaciones/nueva')

const SECTIONS = NAV_ITEMS.map((n) => n.to.split('/')[1] ?? '')
const segments = (path: string) => path.split('/').filter(Boolean)

/** Hacia dónde gira la pantalla: a otra sección del menú (de lado), más adentro o de vuelta. */
function pageTurn(from: string, to: string): PageTurn {
  const a = segments(from)
  const b = segments(to)
  if (a[0] === b[0]) return b.length > a.length ? { kind: 'in', dir: 1 } : b.length < a.length ? { kind: 'out', dir: -1 } : { kind: 'side', dir: 1 }
  if (b.length > 1 && a.length <= 1) return { kind: 'in', dir: 1 }
  const index = (seg: string | undefined) => {
    const i = SECTIONS.indexOf(seg ?? '')
    return i === -1 ? SECTIONS.length : i
  }
  return { kind: 'side', dir: index(b[0]) >= index(a[0]) ? 1 : -1 }
}

/**
 * Una pantalla. Mientras sale queda inerte (no recibe clics ni foco y los lectores
 * de pantalla la ignoran): solo se puede usar la pantalla nueva.
 */
function PageFrame({ turn, variants, footer, children }: { turn: PageTurn; variants: Variants; footer: boolean; children: ReactNode }) {
  const present = useIsPresent()
  return (
    <m.main
      id={present ? 'contenido' : undefined}
      inert={!present}
      custom={turn}
      variants={variants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ transformOrigin: '50% 8rem' }}
      className={`mx-auto w-full max-w-6xl flex-1 px-4 pt-6 sm:px-6 sm:pt-10 md:pb-16 ${footer ? 'pb-12' : 'pb-32'}`}
    >
      {children}
    </m.main>
  )
}

/** Pantalla actual con transición 3D al cambiar y un sonido de "pasar de página". */
function AnimatedPage() {
  const location = useLocation()
  // El elemento de la ruta se pasa como hijo: la pantalla que sale conserva su contenido.
  const outlet = useOutlet()
  const effects3d = usePreferences((s) => s.effects3d)
  const reduce = usePreferences((s) => s.reduceMotion) || prefersReducedMotion()
  const key = transitionKey(location.pathname)

  // Giro según de dónde viene (estado derivado, como los pasos del asistente).
  const [nav, setNav] = useState<{ key: string; turn: PageTurn }>({ key, turn: { kind: 'side', dir: 1 } })
  if (nav.key !== key) setNav({ key, turn: pageTurn(nav.key, key) })
  const turn = nav.key === key ? nav.turn : pageTurn(nav.key, key)

  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    playSound('navigate')
  }, [key])

  const flat = !effects3d || reduce
  return (
    <div className="flex flex-1 flex-col overflow-x-clip [perspective:1400px]">
      <AnimatePresence mode="wait" initial={false} custom={turn}>
        <PageFrame key={key} turn={turn} footer={!isFocusedFlow(location.pathname)} variants={flat ? pageFlatVariants : page3dVariants}>
          {outlet}
        </PageFrame>
      </AnimatePresence>
    </div>
  )
}

export function AppLayout() {
  const status = useSession((s) => s.status)
  // El perfil recordado en el dispositivo abre la app sin esperar al servidor.
  const { data: remembered, isPlaceholderData, isError, error, refetch } = useProfile()
  // Enviar a la bienvenida solo con el perfil confirmado por el servidor.
  const profile = isPlaceholderData && !remembered?.onboarded ? undefined : remembered
  const location = useLocation()
  useIdlePreload()

  if (status === 'loading') return <RouteLoading />
  if (status === 'signedOut') return <Navigate to="/login" replace />
  if (!profile) {
    return isError ? (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <ErrorState error={error} onRetry={() => void refetch()} />
      </div>
    ) : (
      <RouteLoading />
    )
  }
  if (!profile.onboarded) return <Navigate to="/bienvenida" replace />

  return (
    <div className="app-backdrop isolate flex min-h-dvh flex-col">
      <a
        href="#contenido"
        className="sr-only z-50 rounded-xl bg-primary px-4 py-3 font-semibold text-on-primary focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Saltar al contenido
      </a>
      {/* Ondas del fondo solo en el inicio (fuera de <main>, que se anima con transform) */}
      {location.pathname === '/' && <BackdropWaves className="fixed -z-10" />}
      <TopNav />
      <AnimatedPage />
      {!isFocusedFlow(location.pathname) && <AppFooter />}
      <BottomNav />
    </div>
  )
}
