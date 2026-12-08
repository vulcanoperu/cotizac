import type { ReactNode } from 'react'
import { Badge, ClayDefs as Defs, ClayFrame as Frame, Ground, Rays, Sheet } from './clay'
import { useClayIds as useIds, type ClayIds as Ids } from './clayIds'

/**
 * Ilustraciones "clay" originales para las pantallas de acceso.
 * Paleta lavanda monocromática, luz desde arriba, sombra de contacto suave.
 */

interface ArtProps {
  className?: string
}

/** Acceso: cotización con check. */
export function QuoteAccessArt({ className }: ArtProps) {
  const ids = useIds()
  return (
    <Frame className={className}>
      <Defs ids={ids} />
      <Ground ids={ids} />
      <g transform="rotate(-8 118 100)">
        <Sheet ids={ids} x={66} y={26} w={112} h={148} />
        <text x="96" y="58" fontFamily="inherit" fontSize="15" fontWeight="800" fill="#7464C8">
          Cotización
        </text>
        <g fill="#CFC6F8">
          <rect x="82" y="74" width="48" height="7" rx="3.5" />
          <rect x="138" y="74" width="24" height="7" rx="3.5" />
          <rect x="82" y="88" width="40" height="7" rx="3.5" />
          <rect x="138" y="88" width="20" height="7" rx="3.5" />
        </g>
        <rect x="78" y="104" width="88" height="15" rx="7.5" fill="#CDBFFB" />
        <g fill="#9C86F2">
          <rect x="86" y="108.5" width="20" height="6" rx="3" />
          <rect x="112" y="108.5" width="18" height="6" rx="3" />
          <rect x="138" y="108.5" width="20" height="6" rx="3" />
        </g>
        <g fill="#D9D2FA">
          <rect x="82" y="128" width="30" height="7" rx="3.5" />
          <rect x="118" y="128" width="20" height="7" rx="3.5" />
          <rect x="82" y="142" width="22" height="7" rx="3.5" />
        </g>
      </g>
      <Badge ids={ids} cx={172} cy={146} r={27} />
      <Rays />
    </Frame>
  )
}

/** Registro: ficha de persona con "+". */
export function NewAccountArt({ className }: ArtProps) {
  const ids = useIds()
  return (
    <Frame className={className}>
      <Defs ids={ids} />
      <Ground ids={ids} />
      <g transform="rotate(-7 118 100)">
        <Sheet ids={ids} x={66} y={26} w={112} h={146} />
        <circle cx="122" cy="62" r="15" fill={`url(#${ids.lilac})`} />
        <path d="M96 104 a26 22 0 0 1 52 0 v2 a4 4 0 0 1 -4 4 H100 a4 4 0 0 1 -4 -4 Z" fill={`url(#${ids.lilac})`} />
        <ellipse cx="117" cy="56" rx="6" ry="3.5" fill="#FFFFFF" opacity="0.35" />
        <g fill="#C9BEF8">
          <rect x="84" y="124" width="76" height="8" rx="4" />
          <rect x="84" y="139" width="56" height="8" rx="4" />
          <rect x="84" y="154" width="36" height="8" rx="4" />
        </g>
      </g>
      <Badge ids={ids} cx={174} cy={138} r={27} kind="plus" />
      <Rays />
    </Frame>
  )
}

/** Sobre abierto: la carta asoma con el icono indicado. */
function Envelope({ ids, children }: { ids: Ids; children: ReactNode }) {
  return (
    <g filter={`url(#${ids.shadow})`}>
      {/* interior / solapa trasera */}
      <path d="M42 104 L120 52 L198 104 V160 a14 14 0 0 1 -14 14 H56 a14 14 0 0 1 -14 -14 Z" fill={`url(#${ids.lilac})`} />
      {/* carta */}
      <rect x="70" y="30" width="100" height="112" rx="12" fill={`url(#${ids.paper})`} />
      {children}
      {/* bolsillo frontal */}
      <path d="M42 106 L120 146 L198 106 V160 a14 14 0 0 1 -14 14 H56 a14 14 0 0 1 -14 -14 Z" fill={`url(#${ids.soft})`} />
      <path d="M48 168 L104 134 M192 168 L136 134" stroke="#C7BAF7" strokeWidth="2" strokeLinecap="round" />
      <path d="M44 107 L120 146 L196 107" stroke="#FFFFFF" strokeOpacity="0.9" strokeWidth="2" fill="none" strokeLinejoin="round" />
    </g>
  )
}

/** Recuperar contraseña: sobre con llave. */
export function RecoverArt({ className }: ArtProps) {
  const ids = useIds()
  return (
    <Frame className={className}>
      <Defs ids={ids} />
      <Ground ids={ids} rx={76} />
      <Envelope ids={ids}>
        <g stroke="#8C6FF0" strokeWidth="8" strokeLinecap="round" fill="none">
          <circle cx="132" cy="58" r="12" />
          <path d="M124 67 L104 89" />
          <path d="M112 81 L119 87 M106 87 L112 93" strokeWidth="6" />
        </g>
        <g fill="#CFC6F8">
          <rect x="94" y="104" width="52" height="7" rx="3.5" />
          <rect x="102" y="117" width="36" height="7" rx="3.5" />
        </g>
      </Envelope>
      <Rays x={188} y={8} />
    </Frame>
  )
}

/** Nueva contraseña: escudo con candado. */
export function NewPasswordArt({ className }: ArtProps) {
  const ids = useIds()
  const shield = (inset: number) => {
    const t = 20 + inset
    const b = 176 - inset
    const l = 52 + inset
    const r = 188 - inset
    return `M120 ${t} C138 ${t + 12} 160 ${t + 18} ${r} ${t + 18} V${t + 70} C${r} ${b - 40} 152 ${b - 14} 120 ${b} C88 ${b - 14} ${l} ${b - 40} ${l} ${t + 70} V${t + 18} C80 ${t + 18} 102 ${t + 12} 120 ${t} Z`
  }
  return (
    <Frame className={className}>
      <Defs ids={ids} />
      <Ground ids={ids} rx={58} />
      <g filter={`url(#${ids.shadow})`}>
        <path d={shield(0)} fill={`url(#${ids.lilac})`} />
        <path d={shield(12)} fill={`url(#${ids.soft})`} />
      </g>
      <path d="M102 92 V80 a18 18 0 0 1 36 0 V92" stroke="#6E52E6" strokeWidth="10" fill="none" strokeLinecap="round" />
      <rect x="90" y="88" width="60" height="50" rx="13" fill={`url(#${ids.badge})`} filter={`url(#${ids.shadow})`} />
      <ellipse cx="104" cy="97" rx="9" ry="4" fill="#FFFFFF" opacity="0.3" />
      <circle cx="120" cy="108" r="7" fill="#FFFFFF" />
      <rect x="116.5" y="110" width="7" height="15" rx="3.5" fill="#FFFFFF" />
      <Badge ids={ids} cx={170} cy={146} r={25} />
      <Rays x={186} y={6} />
    </Frame>
  )
}

/** Verificar correo: sobre con check. */
export function VerifyEmailArt({ className }: ArtProps) {
  const ids = useIds()
  return (
    <Frame className={className}>
      <Defs ids={ids} />
      <Ground ids={ids} rx={76} />
      <Envelope ids={ids}>
        <g fill="#C3B6F8">
          <rect x="86" y="48" width="68" height="8" rx="4" />
          <rect x="86" y="63" width="60" height="8" rx="4" />
          <rect x="86" y="78" width="44" height="8" rx="4" />
        </g>
      </Envelope>
      <Badge ids={ids} cx={120} cy={140} r={25} />
      <Rays x={188} y={8} />
    </Frame>
  )
}
