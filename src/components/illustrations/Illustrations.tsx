import { m } from 'motion/react'
import { useId, type ReactNode } from 'react'
import { SPRING } from '@/components/motion/tokens'
import { cn } from '@/utils/cn'

/**
 * Ilustraciones vectoriales originales con estética "clay":
 * volúmenes suaves, luz difusa desde arriba-izquierda, sombra de contacto.
 * Ligeras (SVG en línea), sin recursos externos. Respaldo de las escenas 3D.
 */

interface ArtProps {
  className?: string
  /** Animación breve de entrada (no hay bucles permanentes) */
  animated?: boolean
}

function Frame({ className, animated = true, children, label }: ArtProps & { children: ReactNode; label?: string }) {
  return (
    <m.svg
      viewBox="0 0 200 200"
      className={cn('h-auto w-full', className)}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      initial={animated ? { opacity: 0, scale: 0.85, y: 8 } : false}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={SPRING.bouncy}
    >
      {children}
    </m.svg>
  )
}

function Sparkle({ x, y, s = 1, fill = '#FFB86B' }: { x: number; y: number; s?: number; fill?: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 -8 C1 -2 2 -1 8 0 C2 1 1 2 0 8 C-1 2 -2 1 -8 0 C-2 -1 -1 -2 0 -8Z"
      fill={fill}
    />
  )
}

function ContactShadow({ cx = 100, cy = 182, rx = 60 }: { cx?: number; cy?: number; rx?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={7} fill="#4A3AA8" opacity="0.12" />
}

export function DocumentArt({ className, animated }: ArtProps) {
  const id = useId().replace(/:/g, '')
  return (
    <Frame className={className} animated={animated}>
      <defs>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#ECEBF8" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#A99CF3" />
          <stop offset="1" stopColor="#7A66E6" />
        </linearGradient>
        <radialGradient id={`${id}c`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FFE1B8" />
          <stop offset="0.55" stopColor="#FFB86B" />
          <stop offset="1" stopColor="#F09440" />
        </radialGradient>
      </defs>
      <ContactShadow rx={56} />
      <rect x="44" y="34" width="94" height="128" rx="20" fill={`url(#${id}b)`} transform="rotate(-9 91 98)" />
      <rect x="56" y="30" width="96" height="134" rx="20" fill={`url(#${id}p)`} />
      <rect x="56.5" y="30.5" width="95" height="133" rx="19.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.9" />
      <rect x="70" y="48" width="42" height="11" rx="5.5" fill="#6854D9" />
      <rect x="70" y="70" width="66" height="7" rx="3.5" fill="#DCD7F7" />
      <rect x="70" y="84" width="52" height="7" rx="3.5" fill="#DCD7F7" />
      <rect x="70" y="98" width="60" height="7" rx="3.5" fill="#DCD7F7" />
      <rect x="70" y="122" width="30" height="8" rx="4" fill="#BDB3F4" />
      <circle cx="150" cy="140" r="26" fill={`url(#${id}c)`} />
      <ellipse cx="142" cy="129" rx="9" ry="5" fill="#FFFFFF" opacity="0.45" />
      <path d="M139 141l8 8 14-16" stroke="#202438" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Sparkle x={40} y={44} s={0.9} />
      <Sparkle x={168} y={58} s={0.7} fill="#9A8CF5" />
      <Sparkle x={176} y={98} s={0.45} />
    </Frame>
  )
}

export function PeopleArt({ className, animated }: ArtProps) {
  const id = useId().replace(/:/g, '')
  return (
    <Frame className={className} animated={animated}>
      <defs>
        <radialGradient id={`${id}a`} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#C8BFFA" />
          <stop offset="1" stopColor="#7E6BE8" />
        </radialGradient>
        <radialGradient id={`${id}o`} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#FFE0B5" />
          <stop offset="1" stopColor="#F59E4C" />
        </radialGradient>
        <radialGradient id={`${id}s`} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#FFE9D6" />
          <stop offset="1" stopColor="#E9B48A" />
        </radialGradient>
      </defs>
      <ContactShadow rx={64} />
      {/* persona de atrás */}
      <path d="M100 176c0-30 14-52 34-52s34 22 34 52z" fill={`url(#${id}a)`} />
      <circle cx="134" cy="94" r="22" fill={`url(#${id}s)`} />
      <path d="M112 90c2-16 14-24 26-22 12 2 18 12 18 22-8-6-24-8-44 0z" fill="#3B3363" />
      {/* persona de adelante */}
      <path d="M30 178c0-36 18-60 44-60s44 24 44 60z" fill={`url(#${id}o)`} />
      <circle cx="74" cy="84" r="27" fill={`url(#${id}s)`} />
      <path d="M46 82c0-22 16-32 30-30 16 2 26 14 25 28-10-10-30-12-55 2z" fill="#202438" />
      <ellipse cx="64" cy="74" rx="8" ry="4" fill="#FFFFFF" opacity="0.35" />
      <Sparkle x={160} y={40} s={0.8} />
      <Sparkle x={32} y={44} s={0.55} fill="#9A8CF5" />
    </Frame>
  )
}

export function BoxArt({ className, animated }: ArtProps) {
  const id = useId().replace(/:/g, '')
  return (
    <Frame className={className} animated={animated}>
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFE3C0" />
          <stop offset="1" stopColor="#FFC685" />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFB86B" />
          <stop offset="1" stopColor="#F29A44" />
        </linearGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F09A48" />
          <stop offset="1" stopColor="#D97F2C" />
        </linearGradient>
      </defs>
      <ContactShadow rx={62} />
      <path d="M100 52l62 30-62 30-62-30z" fill={`url(#${id}t)`} stroke="#FFF3E3" strokeWidth="2" strokeLinejoin="round" />
      <path d="M38 82l62 30v66l-62-30z" fill={`url(#${id}l)`} />
      <path d="M162 82l-62 30v66l62-30z" fill={`url(#${id}r)`} />
      <path d="M69 67l62 30v14l-12 6V103L57 73z" fill="#6854D9" opacity="0.92" />
      <rect x="114" y="128" width="34" height="22" rx="6" transform="skewY(-26) translate(0 62)" fill="#FFFFFF" opacity="0.92" />
      <Sparkle x={166} y={48} s={0.85} fill="#9A8CF5" />
      <Sparkle x={34} y={56} s={0.6} />
    </Frame>
  )
}

export function QuotesArt({ className, animated }: ArtProps) {
  const id = useId().replace(/:/g, '')
  return (
    <Frame className={className} animated={animated}>
      <defs>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#ECEBF8" />
        </linearGradient>
      </defs>
      <ContactShadow rx={60} />
      <rect x="40" y="58" width="96" height="112" rx="18" fill="#C9C1F7" transform="rotate(-12 88 114)" />
      <rect x="58" y="44" width="96" height="120" rx="18" fill="#FFD7A8" transform="rotate(6 106 104)" />
      <rect x="52" y="40" width="96" height="126" rx="18" fill={`url(#${id}p)`} />
      <rect x="66" y="58" width="36" height="10" rx="5" fill="#6854D9" />
      <rect x="66" y="80" width="66" height="7" rx="3.5" fill="#DCD7F7" />
      <rect x="66" y="94" width="50" height="7" rx="3.5" fill="#DCD7F7" />
      <rect x="66" y="108" width="58" height="7" rx="3.5" fill="#DCD7F7" />
      <rect x="66" y="136" width="68" height="14" rx="7" fill="#E3F5EC" />
      <rect x="72" y="140" width="28" height="6" rx="3" fill="#16865D" />
      <Sparkle x={160} y={42} s={0.9} />
      <Sparkle x={38} y={46} s={0.55} fill="#9A8CF5" />
    </Frame>
  )
}

export function SuccessArt({ className, animated }: ArtProps) {
  const id = useId().replace(/:/g, '')
  return (
    <Frame className={className} animated={animated} label="Confirmación exitosa">
      <defs>
        <radialGradient id={`${id}g`} cx="0.35" cy="0.3" r="0.85">
          <stop offset="0" stopColor="#6FE0B3" />
          <stop offset="0.6" stopColor="#21A673" />
          <stop offset="1" stopColor="#13805A" />
        </radialGradient>
      </defs>
      <ContactShadow rx={50} cy={180} />
      <circle cx="100" cy="98" r="70" fill="#E3F5EC" />
      <circle cx="100" cy="98" r="52" fill={`url(#${id}g)`} />
      <ellipse cx="84" cy="74" rx="16" ry="8" fill="#FFFFFF" opacity="0.35" />
      <m.path
        d="M76 100l17 17 33-36"
        stroke="#FFFFFF"
        strokeWidth="11"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={animated === false ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.35, delay: 0.15, ease: 'easeOut' }}
      />
      <Sparkle x={34} y={50} s={1} />
      <Sparkle x={170} y={44} s={0.8} fill="#9A8CF5" />
      <Sparkle x={172} y={140} s={0.6} />
    </Frame>
  )
}

export function PlanArt({ className, animated }: ArtProps) {
  const id = useId().replace(/:/g, '')
  return (
    <Frame className={className} animated={animated}>
      <defs>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8F7FF0" />
          <stop offset="1" stopColor="#5643C9" />
        </linearGradient>
        <radialGradient id={`${id}o`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FFE1B8" />
          <stop offset="1" stopColor="#F09440" />
        </radialGradient>
      </defs>
      <ContactShadow rx={62} />
      <rect x="28" y="56" width="144" height="96" rx="22" fill={`url(#${id}c)`} transform="rotate(-6 100 104)" />
      <rect x="44" y="76" width="30" height="22" rx="6" fill="#FFD7A8" transform="rotate(-6 100 104)" />
      <rect x="44" y="120" width="70" height="8" rx="4" fill="#FFFFFF" opacity="0.6" transform="rotate(-6 100 104)" />
      <circle cx="150" cy="148" r="24" fill={`url(#${id}o)`} />
      <text x="150" y="155" textAnchor="middle" fontSize="19" fontWeight="800" fill="#202438" fontFamily="Plus Jakarta Sans Variable, sans-serif">
        S/
      </text>
      <Sparkle x={36} y={40} s={0.8} />
      <Sparkle x={172} y={60} s={0.6} fill="#9A8CF5" />
    </Frame>
  )
}

export function SearchEmptyArt({ className, animated }: ArtProps) {
  return (
    <Frame className={className} animated={animated}>
      <ContactShadow rx={48} />
      <circle cx="88" cy="88" r="46" fill="#EEEBFC" stroke="#9A8CF5" strokeWidth="12" />
      <ellipse cx="74" cy="72" rx="12" ry="7" fill="#FFFFFF" opacity="0.8" />
      <path d="M122 124l32 32" stroke="#6854D9" strokeWidth="18" strokeLinecap="round" />
      <Sparkle x={160} y={50} s={0.8} />
    </Frame>
  )
}

export function CloudOffArt({ className, animated }: ArtProps) {
  return (
    <Frame className={className} animated={animated}>
      <ContactShadow rx={56} />
      <path d="M58 140a30 30 0 0 1 4-60 40 40 0 0 1 76-6 32 32 0 0 1 4 66z" fill="#EEEBFC" stroke="#C9C1F7" strokeWidth="4" />
      <path d="M84 104h32M100 88v32" stroke="#6854D9" strokeWidth="9" strokeLinecap="round" transform="rotate(45 100 104)" />
      <Sparkle x={160} y={44} s={0.7} />
    </Frame>
  )
}
