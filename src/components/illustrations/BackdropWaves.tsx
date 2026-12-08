import { cn } from '@/utils/cn'

/** Ondas decorativas de fondo (acceso, configuración inicial e inicio). Solo tokens. */
export function BackdropWaves({ className }: { className?: string }) {
  return (
    <svg className={cn('pointer-events-none absolute inset-0 h-full w-full text-primary', className)} viewBox="0 0 1440 1000" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 0 H520 C420 120 300 160 210 260 C120 360 90 420 0 470 Z" fill="currentColor" opacity="0.06" />
      <path d="M0 0 H340 C260 90 170 130 100 200 C50 250 30 290 0 320 Z" fill="currentColor" opacity="0.05" />
      <path d="M1440 1000 H980 C1080 900 1180 860 1260 770 C1340 680 1380 640 1440 600 Z" fill="currentColor" opacity="0.07" />
    </svg>
  )
}
