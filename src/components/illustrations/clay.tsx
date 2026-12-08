import { m } from 'motion/react'
import type { ReactNode } from 'react'
import { SPRING } from '@/components/motion/tokens'
import { cn } from '@/utils/cn'
import type { ClayIds } from './clayIds'

/**
 * Piezas comunes de las ilustraciones "clay" (SVG originales, sin recursos externos):
 * degradados lavanda, insignias, destellos y sombras de contacto.
 */

export function ClayDefs({ ids }: { ids: ClayIds }) {
  return (
    <defs>
      <linearGradient id={ids.paper} x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset="1" stopColor="#E8E3FB" />
      </linearGradient>
      <linearGradient id={ids.fold} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#C9BEFA" />
        <stop offset="1" stopColor="#A592F5" />
      </linearGradient>
      <radialGradient id={ids.badge} cx="0.35" cy="0.3" r="0.85">
        <stop offset="0" stopColor="#A996FF" />
        <stop offset="0.6" stopColor="#7A5CF0" />
        <stop offset="1" stopColor="#5E40D8" />
      </radialGradient>
      <linearGradient id={ids.lilac} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#B9A9FA" />
        <stop offset="1" stopColor="#8C74EE" />
      </linearGradient>
      <linearGradient id={ids.soft} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#F4F1FE" />
        <stop offset="1" stopColor="#D9D0FA" />
      </linearGradient>
      <radialGradient id={ids.gold} cx="0.35" cy="0.3" r="0.85">
        <stop offset="0" stopColor="#FFE6A8" />
        <stop offset="0.55" stopColor="#FFC24D" />
        <stop offset="1" stopColor="#F29A1F" />
      </radialGradient>
      <radialGradient id={ids.green} cx="0.35" cy="0.3" r="0.85">
        <stop offset="0" stopColor="#8EEBB8" />
        <stop offset="0.6" stopColor="#35C27A" />
        <stop offset="1" stopColor="#1E9A5C" />
      </radialGradient>
      <radialGradient id={ids.skin} cx="0.4" cy="0.35" r="0.8">
        <stop offset="0" stopColor="#FFDCC2" />
        <stop offset="1" stopColor="#F0B48E" />
      </radialGradient>
      <linearGradient id={ids.hair} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#6B4A3C" />
        <stop offset="1" stopColor="#4A3129" />
      </linearGradient>
      <linearGradient id={ids.leaf} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#8FE07A" />
        <stop offset="1" stopColor="#3FAE4E" />
      </linearGradient>
      <filter id={ids.shadow} x="-30%" y="-30%" width="160%" height="170%">
        <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#4A3AA8" floodOpacity="0.2" />
      </filter>
      <filter id={ids.blur} x="-50%" y="-200%" width="200%" height="500%">
        <feGaussianBlur stdDeviation="6" />
      </filter>
    </defs>
  )
}

/** Lienzo con entrada breve (sin bucles). Decorativo: oculto a lectores de pantalla. */
export function ClayFrame({ className, children, viewBox = '0 0 240 200' }: { className?: string; children: ReactNode; viewBox?: string }) {
  return (
    <m.svg
      viewBox={viewBox}
      className={cn('h-auto w-full', className)}
      aria-hidden="true"
      focusable="false"
      initial={{ opacity: 0, scale: 0.86, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={SPRING.bouncy}
    >
      {children}
    </m.svg>
  )
}

/** Tres trazos de "destello". */
export function Rays({ x = 186, y = 14, color = '#8D74F2', s = 1 }: { x?: number; y?: number; color?: string; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={color} strokeWidth="7" strokeLinecap="round">
      <path d="M0 14 L5 1" />
      <path d="M13 30 L25 22" />
      <path d="M17 50 H31" />
    </g>
  )
}

/** Estrella de cuatro puntas. */
export function Star({ x, y, s = 1, fill = '#FFC24D' }: { x: number; y: number; s?: number; fill?: string }) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -10 C1.5 -3 3 -1.5 10 0 C3 1.5 1.5 3 0 10 C-1.5 3 -3 1.5 -10 0 C-3 -1.5 -1.5 -3 0 -10Z" fill={fill} />
}

export function Ground({ ids, cx = 120, cy = 186, rx = 64 }: { ids: ClayIds; cx?: number; cy?: number; rx?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={8} fill="#4A3AA8" opacity="0.16" filter={`url(#${ids.blur})`} />
}

/** Insignia circular con check o "+" (morada, dorada o verde). */
export function Badge({
  ids,
  cx,
  cy,
  r = 25,
  kind = 'check',
  tone = 'badge',
}: {
  ids: ClayIds
  cx: number
  cy: number
  r?: number
  kind?: 'check' | 'plus'
  tone?: 'badge' | 'gold' | 'green'
}) {
  const k = r / 25
  return (
    <g filter={`url(#${ids.shadow})`}>
      <circle cx={cx} cy={cy} r={r + 3} fill="#FFFFFF" opacity="0.9" />
      <circle cx={cx} cy={cy} r={r} fill={`url(#${ids[tone]})`} />
      <ellipse cx={cx - 7 * k} cy={cy - 10 * k} rx={9 * k} ry={5 * k} fill="#FFFFFF" opacity="0.28" />
      {kind === 'check' ? (
        <path
          d={`M${cx - 10 * k} ${cy + 1 * k} l${7 * k} ${7 * k} l${13 * k} ${-15 * k}`}
          stroke="#FFFFFF"
          strokeWidth={6 * k}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path d={`M${cx} ${cy - 11 * k} V${cy + 11 * k} M${cx - 11 * k} ${cy} H${cx + 11 * k}`} stroke="#FFFFFF" strokeWidth={6.5 * k} strokeLinecap="round" />
      )}
    </g>
  )
}

/** Hoja con esquina doblada (arriba a la izquierda). */
export function Sheet({ ids, x, y, w, h }: { ids: ClayIds; x: number; y: number; w: number; h: number }) {
  const r = 14
  const f = 24
  return (
    <g filter={`url(#${ids.shadow})`}>
      <path
        d={`M${x + f} ${y} H${x + w - r} a${r} ${r} 0 0 1 ${r} ${r} V${y + h - r} a${r} ${r} 0 0 1 ${-r} ${r} H${x + r} a${r} ${r} 0 0 1 ${-r} ${-r} V${y + f} Z`}
        fill={`url(#${ids.paper})`}
      />
      <path d={`M${x + f} ${y} V${y + f - 7} a7 7 0 0 1 -7 7 H${x} Z`} fill={`url(#${ids.fold})`} />
    </g>
  )
}

/** Fondo circular lavanda detrás de la ilustración. */
export function Halo({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return <circle cx={cx} cy={cy} r={r} fill="#E9E3FD" opacity="0.85" />
}
