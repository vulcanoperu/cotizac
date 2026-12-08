import { create } from 'zustand'
import { playSound, type SoundName } from '@/lib/sound'

export type ToastTone = 'success' | 'error' | 'info'

export interface Toast {
  id: number
  tone: ToastTone
  title: string
  message?: string
}

interface ToastState {
  toasts: Toast[]
  push: (t: Omit<Toast, 'id'>) => void
  dismiss: (id: number) => void
}

let seq = 0

export const useToasts = create<ToastState>()((set, get) => ({
  toasts: [],
  push: (t) => {
    const id = ++seq
    set({ toasts: [...get().toasts.slice(-2), { ...t, id }] })
    window.setTimeout(() => get().dismiss(id), t.tone === 'error' ? 7000 : 4200)
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((x) => x.id !== id) }),
}))

/**
 * `sound`: el sonido que acompaña al aviso. Por defecto, "success" o "error";
 * `null` si la acción ya sonó (p. ej. el tacho de basura al eliminar).
 */
interface ToastOptions {
  sound?: SoundName | null
}

const DEFAULT_SOUND: Record<ToastTone, SoundName | null> = { success: 'success', error: 'error', info: null }

function show(tone: ToastTone, title: string, message?: string, opts: ToastOptions = {}) {
  const sound = opts.sound === undefined ? DEFAULT_SOUND[tone] : opts.sound
  if (sound) playSound(sound)
  useToasts.getState().push({ tone, title, message })
}

export const toast = {
  success: (title: string, message?: string, opts?: ToastOptions) => show('success', title, message, opts),
  error: (title: string, message?: string, opts?: ToastOptions) => show('error', title, message, opts),
  info: (title: string, message?: string, opts?: ToastOptions) => show('info', title, message, opts),
}
