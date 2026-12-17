import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_APP_COLOR, DEFAULT_CUSTOM_COLOR, type AppColorChoice } from '@/lib/appColors'

export type ThemePref = 'light' | 'dark' | 'system'

interface PreferencesState {
  theme: ThemePref
  /** Color principal de la interfaz (solo en este dispositivo) */
  appColor: AppColorChoice
  /** Color propio ("#rrggbb") cuando appColor es 'custom' */
  customAppColor: string
  setCustomAppColor: (hex: string) => void
  setAppColor: (c: AppColorChoice) => void
  largeText: boolean
  reduceMotion: boolean
  celebratedFirstQuote: boolean
  effects3d: boolean
  /** Sonidos en las interacciones (por defecto, sí) */
  sounds: boolean
  setSounds: (v: boolean) => void
  setTheme: (t: ThemePref) => void
  setEffects3d: (v: boolean) => void
  setLargeText: (v: boolean) => void
  setReduceMotion: (v: boolean) => void
  markCelebrated: () => void
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: 'light',
      appColor: DEFAULT_APP_COLOR,
      setAppColor: (appColor) => set({ appColor }),
      customAppColor: DEFAULT_CUSTOM_COLOR,
      setCustomAppColor: (customAppColor) => set({ customAppColor }),
      largeText: false,
      reduceMotion: false,
      celebratedFirstQuote: false,
      effects3d: true,
      sounds: true,
      setSounds: (sounds) => set({ sounds }),
      setTheme: (theme) => set({ theme }),
      setEffects3d: (effects3d) => set({ effects3d }),
      setLargeText: (largeText) => set({ largeText }),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
      markCelebrated: () => set({ celebratedFirstQuote: true }),
    }),
    { name: 'cotiza.prefs.v1' },
  ),
)

/** true si el sistema o la app piden reducir el movimiento */
export function prefersReducedMotion(): boolean {
  const app = usePreferences.getState().reduceMotion
  const sys = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  return app || Boolean(sys)
}
