import { playSound } from '@/lib/sound'
import { prefersReducedMotion } from '@/stores/preferences'

/**
 * Confeti breve (≈900 ms) reservado para hitos: la primera cotización.
 * Carga diferida de canvas-confetti y respeto total a "reducir movimiento".
 */
export async function celebrateMilestone(): Promise<void> {
  playSound('celebrate')
  if (prefersReducedMotion()) return
  const { default: confetti } = await import('canvas-confetti')
  const colors = ['#6854D9', '#FFB86B', '#16865D', '#9A8CF5', '#FFFFFF']
  const base = { particleCount: 70, spread: 70, startVelocity: 42, ticks: 140, colors, disableForReducedMotion: true, scalar: 0.95 }
  void confetti({ ...base, angle: 60, origin: { x: 0.1, y: 0.75 } })
  void confetti({ ...base, angle: 120, origin: { x: 0.9, y: 0.75 } })
}
