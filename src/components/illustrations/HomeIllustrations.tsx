import { useId } from 'react'
import { cn } from '@/utils/cn'

/**
 * Íconos "clay" de los accesos del inicio (SVG originales, decorativos).
 * Estáticos: la tarjeta que los contiene se anima al pasar el cursor.
 */

interface IconProps {
  className?: string
}

function useIds() {
  const id = useId().replace(/:/g, '')
  return { a: `${id}a`, b: `${id}b`, c: `${id}c`, s: `${id}s` }
}

function Shadow({ id }: { id: string }) {
  return (
    <filter id={id} x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#4A3AA8" floodOpacity="0.22" />
    </filter>
  )
}

/** Tienda con toldo verde. */
export function BusinessTileArt({ className }: IconProps) {
  const ids = useIds()
  return (
    <svg viewBox="0 0 80 80" className={cn('h-auto w-full', className)} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={ids.a} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5FD6AE" />
          <stop offset="1" stopColor="#1F9E73" />
        </linearGradient>
        <linearGradient id={ids.b} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F1FBF7" />
          <stop offset="1" stopColor="#C5EBDC" />
        </linearGradient>
        <Shadow id={ids.s} />
      </defs>
      <g filter={`url(#${ids.s})`}>
        <path d="M16 34 H64 V65 a4 4 0 0 1 -4 4 H20 a4 4 0 0 1 -4 -4Z" fill={`url(#${ids.b})`} />
        <rect x="23" y="45" width="16" height="13" rx="2.5" fill="#8FD9BE" />
        <path d="M45 69 V48 a3 3 0 0 1 3 -3 h7 a3 3 0 0 1 3 3 V69Z" fill="#1F9E73" />
        <path d="M18 13 H62 a4 4 0 0 1 3.8 2.8 L71 33 a7.75 7.75 0 0 1 -15.5 0 a7.75 7.75 0 0 1 -15.5 0 a7.75 7.75 0 0 1 -15.5 0 a7.75 7.75 0 0 1 -15.5 0 L14.200 15.800 A4 4 0 0 1 18 13Z" fill={`url(#${ids.a})`} />
        <path d="M27 13 L24.500 33 M40 13 V33 M53 13 L55.500 33" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2" fill="none" />
      </g>
    </svg>
  )
}

/** Dos personas moradas. */
export function ClientsTileArt({ className }: IconProps) {
  const ids = useIds()
  return (
    <svg viewBox="0 0 80 80" className={cn('h-auto w-full', className)} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={ids.a} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#C2B3FF" />
          <stop offset="0.6" stopColor="#8E72F2" />
          <stop offset="1" stopColor="#6A4FE0" />
        </radialGradient>
        <radialGradient id={ids.b} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#D9CFFF" />
          <stop offset="1" stopColor="#9C86F2" />
        </radialGradient>
        <Shadow id={ids.s} />
      </defs>
      <g filter={`url(#${ids.s})`}>
        <circle cx="55" cy="33" r="9" fill={`url(#${ids.b})`} />
        <path d="M41 64 a14 13 0 0 1 28 0 v1 a3 3 0 0 1 -3 3 H44 a3 3 0 0 1 -3 -3Z" fill={`url(#${ids.b})`} />
        <circle cx="32" cy="27" r="13" fill={`url(#${ids.a})`} />
        <path d="M11 64 a21 19 0 0 1 42 0 v2 a4 4 0 0 1 -4 4 H15 a4 4 0 0 1 -4 -4Z" fill={`url(#${ids.a})`} />
        <ellipse cx="27" cy="21" rx="5" ry="3" fill="#FFFFFF" opacity="0.35" />
      </g>
    </svg>
  )
}

/** Caja naranja con cinta. */
export function ProductsTileArt({ className }: IconProps) {
  const ids = useIds()
  return (
    <svg viewBox="0 0 80 80" className={cn('h-auto w-full', className)} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={ids.a} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFC46B" />
          <stop offset="1" stopColor="#F5921E" />
        </linearGradient>
        <linearGradient id={ids.b} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F2A23A" />
          <stop offset="1" stopColor="#D97A0E" />
        </linearGradient>
        <linearGradient id={ids.c} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFE7C2" />
          <stop offset="1" stopColor="#FFD39A" />
        </linearGradient>
        <Shadow id={ids.s} />
      </defs>
      <g filter={`url(#${ids.s})`}>
        {/* tapa */}
        <path d="M40 10 L70 23 L40 36 L10 23Z" fill={`url(#${ids.c})`} />
        {/* lados */}
        <path d="M10 23 L40 36 V70 L10 57Z" fill={`url(#${ids.a})`} />
        <path d="M70 23 L40 36 V70 L70 57Z" fill={`url(#${ids.b})`} />
        {/* cinta */}
        <path d="M25 16.5 L55 29.5 V40 L49 37.5 V32 L19 19Z" fill="#FFF3DF" opacity="0.95" />
        <path d="M10 23 L40 36 L70 23" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1.5" fill="none" strokeLinejoin="round" />
      </g>
    </svg>
  )
}

/** Documento azul con líneas. */
export function QuotesTileArt({ className }: IconProps) {
  const ids = useIds()
  return (
    <svg viewBox="0 0 80 80" className={cn('h-auto w-full', className)} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={ids.a} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7FB0FF" />
          <stop offset="1" stopColor="#3C76E6" />
        </linearGradient>
        <linearGradient id={ids.b} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#C5DBFF" />
          <stop offset="1" stopColor="#8DB4F5" />
        </linearGradient>
        <Shadow id={ids.s} />
      </defs>
      <g filter={`url(#${ids.s})`}>
        <path d="M24 8 H48 L62 22 V66 a6 6 0 0 1 -6 6 H24 a6 6 0 0 1 -6 -6 V14 a6 6 0 0 1 6 -6Z" fill={`url(#${ids.a})`} />
        <path d="M48 8 V18 a4 4 0 0 0 4 4 H62Z" fill={`url(#${ids.b})`} />
        <g fill="#FFFFFF">
          <rect x="27" y="34" width="26" height="5" rx="2.5" />
          <rect x="27" y="45" width="20" height="5" rx="2.5" />
          <rect x="27" y="56" width="14" height="5" rx="2.5" />
        </g>
        <path d="M24 9.5 H46" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  )
}
