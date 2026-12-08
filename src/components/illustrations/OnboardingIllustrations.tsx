import { Badge, ClayDefs, ClayFrame, Ground, Halo, Rays, Sheet, Star } from './clay'
import { useClayIds, type ClayIds } from './clayIds'

/**
 * Ilustraciones "clay" originales de la configuración inicial.
 * Lavanda + acentos dorados y verdes. SVG en línea, decorativas.
 */

interface ArtProps {
  className?: string
}

/** Icono de tienda (trazo blanco) para letreros e insignias. */
function StoreGlyph({ x, y, s = 1, color = '#FFFFFF' }: { x: number; y: number; s?: number; color?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={color} strokeWidth="3.4" fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-14 -4 L-11 -14 H11 L14 -4" />
      <path d="M-14 -4 a4.67 4.67 0 0 0 9.33 0 a4.67 4.67 0 0 0 9.33 0 a4.67 4.67 0 0 0 9.34 0" />
      <path d="M-11 1 V14 H11 V1" />
      <path d="M-4 14 V7 H4 V14" />
    </g>
  )
}

function Plant({ ids, x, y, s = 1 }: { ids: ClayIds; x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0 C-22 -6 -30 -30 -20 -46 C-6 -36 -2 -18 0 0Z" fill={`url(#${ids.leaf})`} />
      <path d="M0 0 C18 -10 34 -32 26 -52 C10 -42 2 -22 0 0Z" fill={`url(#${ids.leaf})`} />
      <path d="M0 0 C-4 -20 2 -44 12 -58 C18 -40 10 -16 0 0Z" fill="#6FCF64" />
      <path d="M-15 -2 H15 L11 24 a5 5 0 0 1 -5 4 H-6 a5 5 0 0 1 -5 -4Z" fill={`url(#${ids.paper})`} filter={`url(#${ids.shadow})`} />
      <rect x="-17" y="-4" width="34" height="7" rx="3.5" fill="#FFFFFF" />
    </g>
  )
}

/** Bienvenida: laptop con cotización, cohete y planta. */
export function WelcomeArt({ className }: ArtProps) {
  const ids = useClayIds()
  return (
    <ClayFrame className={className} viewBox="0 0 300 240">
      <ClayDefs ids={ids} />
      <Halo cx={170} cy={120} r={100} />
      <Ground ids={ids} cx={168} cy={222} rx={110} />
      {/* Pantalla */}
      <g filter={`url(#${ids.shadow})`}>
        <rect x="96" y="66" width="158" height="112" rx="14" fill={`url(#${ids.lilac})`} />
        <rect x="106" y="76" width="138" height="92" rx="8" fill="#C7B9FA" />
      </g>
      {/* Documento que sale de la pantalla */}
      <g filter={`url(#${ids.shadow})`}>
        <path d="M134 40 H214 a10 10 0 0 1 10 10 V150 H124 V50 a10 10 0 0 1 10 -10Z" fill={`url(#${ids.paper})`} />
        <rect x="118" y="142" width="112" height="22" rx="11" fill="#FFFFFF" />
      </g>
      <Badge ids={ids} cx={174} cy={72} r={17} />
      <g fill="#C3B6F8">
        <rect x="142" y="100" width="64" height="7" rx="3.5" />
        <rect x="142" y="113" width="58" height="7" rx="3.5" />
        <rect x="142" y="126" width="40" height="7" rx="3.5" />
      </g>
      {/* Base y teclado */}
      <g filter={`url(#${ids.shadow})`}>
        <path d="M86 178 H264 L284 204 a6 6 0 0 1 -5 9 H71 a6 6 0 0 1 -5 -9Z" fill={`url(#${ids.lilac})`} />
      </g>
      <g fill="#DDD4FC">
        {[0, 1, 2].map((row) =>
          Array.from({ length: 9 }, (_, i) => <rect key={`${row}-${i}`} x={98 + i * 18 - row * 3} y={184 + row * 7} width="13" height="4.5" rx="2" />),
        )}
        <rect x="150" y="205" width="50" height="5" rx="2.5" />
      </g>
      {/* Cohete */}
      <g transform="rotate(18 70 130)">
        <path d="M70 66 C88 82 92 112 86 150 H54 C48 112 52 82 70 66Z" fill={`url(#${ids.paper})`} filter={`url(#${ids.shadow})`} />
        <path d="M70 66 C78 73 83 82 86 92 H54 C57 82 62 73 70 66Z" fill={`url(#${ids.lilac})`} />
        <circle cx="70" cy="112" r="11" fill={`url(#${ids.gold})`} />
        <circle cx="70" cy="112" r="6.5" fill="#E9E3FD" />
        <path d="M54 128 L38 150 a4 4 0 0 0 4 6 L54 150Z" fill={`url(#${ids.lilac})`} />
        <path d="M86 128 L102 150 a4 4 0 0 1 -4 6 L86 150Z" fill={`url(#${ids.lilac})`} />
        <path d="M60 150 H80 C80 166 74 176 70 184 C66 176 60 166 60 150Z" fill={`url(#${ids.gold})`} />
      </g>
      {/* Nube */}
      <g fill="#F4F1FE" filter={`url(#${ids.shadow})`}>
        <circle cx="30" cy="204" r="14" />
        <circle cx="50" cy="196" r="18" />
        <circle cx="72" cy="204" r="14" />
        <rect x="24" y="200" width="54" height="18" rx="9" />
      </g>
      <Plant ids={ids} x={270} y={196} s={0.85} />
      <Star x={128} y={22} s={1.3} />
      <Star x={106} y={44} s={0.85} />
      <Rays x={252} y={18} color="#FFC24D" />
    </ClayFrame>
  )
}

/** Paso 1: persona sonriente con su ficha. */
export function ProfileArt({ className }: ArtProps) {
  const ids = useClayIds()
  return (
    <ClayFrame className={className}>
      <ClayDefs ids={ids} />
      <Halo cx={132} cy={98} r={78} />
      {/* Cuerpo */}
      <path d="M72 186 C74 150 100 132 134 132 C168 132 194 150 196 186Z" fill={`url(#${ids.lilac})`} />
      <rect x="124" y="114" width="20" height="24" rx="8" fill="#F0B48E" />
      {/* Cabeza */}
      <circle cx="98" cy="84" r="9" fill="#F0B48E" />
      <circle cx="170" cy="84" r="9" fill="#F0B48E" />
      <circle cx="134" cy="80" r="38" fill={`url(#${ids.skin})`} />
      <path d="M96 76 C92 46 112 32 136 34 C160 34 176 48 172 72 C164 60 150 54 140 58 C128 50 108 56 96 76Z" fill={`url(#${ids.hair})`} />
      <g stroke="#3B2A24" strokeWidth="4" fill="none" strokeLinecap="round">
        <path d="M112 80 q7 -7 14 0" />
        <path d="M142 80 q7 -7 14 0" />
      </g>
      <circle cx="110" cy="94" r="6" fill="#FF9F9F" opacity="0.45" />
      <circle cx="158" cy="94" r="6" fill="#FF9F9F" opacity="0.45" />
      <path d="M118 96 C122 112 146 112 150 96Z" fill="#8E3B3B" />
      <path d="M121 97 H147 C146 101 122 101 121 97Z" fill="#FFFFFF" />
      {/* Ficha */}
      <g transform="rotate(-6 66 150)" filter={`url(#${ids.shadow})`}>
        <rect x="22" y="124" width="92" height="56" rx="12" fill={`url(#${ids.paper})`} />
        <circle cx="44" cy="146" r="8" fill={`url(#${ids.lilac})`} />
        <path d="M32 168 a12 10 0 0 1 24 0Z" fill={`url(#${ids.lilac})`} />
        <rect x="62" y="140" width="40" height="7" rx="3.5" fill="#C3B6F8" />
        <rect x="62" y="154" width="30" height="7" rx="3.5" fill="#DAD2FA" />
      </g>
      <Badge ids={ids} cx={110} cy={174} r={15} tone="green" />
      <Rays x={186} y={18} color="#FFC24D" />
    </ClayFrame>
  )
}

/** Paso 2: tienda. */
export function StoreArt({ className }: ArtProps) {
  const ids = useClayIds()
  const scallops = [0, 1, 2, 3, 4]
  return (
    <ClayFrame className={className}>
      <ClayDefs ids={ids} />
      <Halo cx={120} cy={96} r={82} />
      <ellipse cx="124" cy="184" rx="96" ry="12" fill={`url(#${ids.lilac})`} />
      <ellipse cx="124" cy="180" rx="96" ry="11" fill="#E4DCFD" />
      {/* Fachada */}
      <g filter={`url(#${ids.shadow})`}>
        <rect x="52" y="86" width="144" height="94" rx="8" fill="#FFF7EC" />
      </g>
      <rect x="68" y="112" width="58" height="44" rx="7" fill={`url(#${ids.lilac})`} />
      <rect x="73" y="117" width="48" height="34" rx="5" fill={`url(#${ids.gold})`} />
      <rect x="140" y="110" width="40" height="70" rx="6" fill={`url(#${ids.lilac})`} />
      <circle cx="171" cy="146" r="3.5" fill="#FFFFFF" />
      {/* Toldo */}
      <g filter={`url(#${ids.shadow})`}>
        <path d="M44 66 H204 L212 92 H36Z" fill="#FFFFFF" />
        {scallops.map((i) => (
          <path key={i} d={`M${36 + i * 35.2} 92 a17.6 17.6 0 0 0 35.2 0 L${36 + i * 35.2 + 31} 66 H${44 + i * 32} Z`} fill={i % 2 ? '#FFFFFF' : `url(#${ids.lilac})`} />
        ))}
      </g>
      {/* Letrero */}
      <g filter={`url(#${ids.shadow})`}>
        <rect x="92" y="34" width="64" height="30" rx="10" fill={`url(#${ids.badge})`} />
      </g>
      <StoreGlyph x={124} y={49} s={0.75} />
      <Plant ids={ids} x={42} y={164} s={0.75} />
      <Rays x={176} y={10} color="#FFC24D" />
    </ClayFrame>
  )
}

/** Paso 3: cotización con sello dorado e insignia de tienda. */
export function PersonalizeArt({ className }: ArtProps) {
  const ids = useClayIds()
  return (
    <ClayFrame className={className}>
      <ClayDefs ids={ids} />
      <Halo cx={124} cy={100} r={84} />
      <Ground ids={ids} cx={128} cy={190} rx={74} />
      <g transform="rotate(-9 124 104)">
        <rect x="58" y="24" width="128" height="156" rx="20" fill={`url(#${ids.lilac})`} filter={`url(#${ids.shadow})`} />
        <Sheet ids={ids} x={70} y={34} w={104} h={134} />
        <rect x="84" y="62" width="40" height="8" rx="4" fill="#D9D2FA" />
        <rect x="82" y="80" width="70" height="17" rx="8.5" fill="#E4DCFD" />
        <text x="88" y="92.5" fontFamily="inherit" fontSize="10" fontWeight="800" fill="#5E40D8" letterSpacing="0.3">
          COTIZACIÓN
        </text>
        <g fill="#CFC6F8">
          <rect x="84" y="108" width="62" height="7" rx="3.5" />
          <rect x="84" y="121" width="48" height="7" rx="3.5" />
          <rect x="84" y="134" width="56" height="7" rx="3.5" />
          <rect x="152" y="121" width="12" height="7" rx="3.5" />
        </g>
        <rect x="96" y="156" width="96" height="24" rx="12" fill="#FFFFFF" filter={`url(#${ids.shadow})`} />
      </g>
      {/* Sello */}
      <path d="M168 66 L162 96 L172 90 L178 100 L182 70Z" fill={`url(#${ids.lilac})`} />
      <Badge ids={ids} cx={172} cy={52} r={22} tone="gold" />
      {/* Insignia tienda */}
      <g filter={`url(#${ids.shadow})`}>
        <rect x="34" y="130" width="52" height="52" rx="14" fill={`url(#${ids.badge})`} />
      </g>
      <StoreGlyph x={60} y={156} s={0.95} />
      <Star x={36} y={98} s={1.2} />
      <Star x={52} y={120} s={0.7} />
      <Rays x={196} y={8} color="#FFC24D" />
    </ClayFrame>
  )
}

/** Final: portapapeles con check, medalla y confeti. */
export function AllSetArt({ className }: ArtProps) {
  const ids = useClayIds()
  return (
    <ClayFrame className={className}>
      <ClayDefs ids={ids} />
      <Halo cx={120} cy={100} r={82} />
      <Ground ids={ids} cx={120} cy={192} rx={70} />
      {/* Cinta trasera */}
      <path d="M44 128 C60 106 180 102 198 122 L194 140 C170 126 74 128 50 146Z" fill="#8C74EE" />
      <g transform="rotate(-8 120 104)">
        <rect x="64" y="38" width="112" height="132" rx="18" fill={`url(#${ids.lilac})`} filter={`url(#${ids.shadow})`} />
        <rect x="76" y="52" width="88" height="106" rx="12" fill={`url(#${ids.paper})`} />
        <rect x="96" y="28" width="48" height="22" rx="8" fill={`url(#${ids.gold})`} />
        <circle cx="120" cy="34" r="4" fill="#B86A10" />
        <Badge ids={ids} cx={120} cy={92} r={22} tone="green" />
        <rect x="92" y="124" width="56" height="7" rx="3.5" fill="#CFC6F8" />
        <rect x="92" y="137" width="40" height="7" rx="3.5" fill="#CFC6F8" />
      </g>
      {/* Cinta delantera */}
      <path d="M38 150 C64 132 172 130 202 140 C204 150 200 160 196 164 C168 150 76 154 46 172Z" fill={`url(#${ids.lilac})`} filter={`url(#${ids.shadow})`} />
      {/* Medalla con estrella */}
      <circle cx="178" cy="158" r="19" fill={`url(#${ids.gold})`} filter={`url(#${ids.shadow})`} />
      <Star x={178} y={158} s={1} fill="#FFF4DA" />
      {/* Confeti */}
      <path d="M44 52 q8 -14 22 -12" stroke="#8C74EE" strokeWidth="8" fill="none" strokeLinecap="round" />
      <path d="M190 64 q12 -6 18 4" stroke="#8C74EE" strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M30 168 q6 10 16 8" stroke="#8C74EE" strokeWidth="7" fill="none" strokeLinecap="round" />
      <Star x={170} y={24} s={1.1} />
      <Star x={40} y={120} s={0.9} />
      <Star x={204} y={104} s={0.8} />
      <Rays x={20} y={70} color="#FFC24D" s={0.8} />
    </ClayFrame>
  )
}
