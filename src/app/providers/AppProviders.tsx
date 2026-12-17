import { QueryClientProvider } from '@tanstack/react-query'
import { LazyMotion, MotionConfig } from 'motion/react'
import { useEffect, type ReactNode } from 'react'
import { applyAppColor } from '@/lib/appColors'
import { queryClient } from '@/lib/queryClient'
import { installClickSounds } from '@/lib/sound'
import { usePreferences } from '@/stores/preferences'

// Las funciones de animación se descargan aparte (no bloquean el primer render).
const loadMotionFeatures = () => import('@/components/motion/features').then((r) => r.default)

function usePreferenceClasses() {
  const { theme, appColor, customAppColor, largeText, reduceMotion } = usePreferences()

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('text-large', largeText)
    root.classList.toggle('reduce-motion', reduceMotion)
  }, [largeText, reduceMotion])

  useEffect(() => {
    const root = document.documentElement
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      root.classList.toggle('theme-dark', dark)
      applyAppColor(root, appColor, customAppColor, dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#12141f' : '#F7F8FC')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme, appColor, customAppColor])
}

export function AppProviders({ children }: { children: ReactNode }) {
  const reduceMotion = usePreferences((s) => s.reduceMotion)
  usePreferenceClasses()
  // Un solo oyente para el sonido de clic de toda la app.
  useEffect(() => installClickSounds(), [])

  return (
    <QueryClientProvider client={queryClient}>
      {/* "user" respeta prefers-reduced-motion del sistema; "always" lo fuerza desde la app */}
      <LazyMotion features={loadMotionFeatures} strict>
        <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>{children}</MotionConfig>
      </LazyMotion>
    </QueryClientProvider>
  )
}
