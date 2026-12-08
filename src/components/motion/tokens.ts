import type { Transition, Variants } from 'motion/react'

/**
 * Catálogo centralizado de movimiento (docs/design-system.md § Movimiento).
 * Solo se animan transform y opacity.
 */
export const DURATION = {
  press: 0.12,
  quick: 0.18,
  base: 0.25,
  enter: 0.3,
  money: 0.4,
  document: 0.6,
  celebrate: 0.9,
} as const

export const EASE = {
  out: [0.22, 1, 0.36, 1] as const,
  inOut: [0.65, 0, 0.35, 1] as const,
}

export const SPRING = {
  soft: { type: 'spring', stiffness: 260, damping: 26, mass: 0.9 } satisfies Transition,
  snappy: { type: 'spring', stiffness: 520, damping: 30 } satisfies Transition,
  bouncy: { type: 'spring', stiffness: 380, damping: 18 } satisfies Transition,
}

/** Cambio de página: desvanecimiento + desplazamiento (250 ms) */
export const pageVariants: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE.out } },
}

/** Contenedor con aparición escalonada de tarjetas */
export const staggerContainer: Variants = {
  initial: {},
  animate: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } },
}

export const cardEnter: Variants = {
  initial: { opacity: 0, y: 14, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: DURATION.enter, ease: EASE.out } },
}

/** Pasos del asistente: dirección +1 avanzar / −1 retroceder */
export const stepVariants: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 40 }),
  center: { opacity: 1, x: 0, transition: { duration: DURATION.base, ease: EASE.out } },
  exit: (dir: number) => ({ opacity: 0, x: dir * -40, transition: { duration: 0.18, ease: EASE.inOut } }),
}

/** Ítems de lista: entrada fluida (200 ms) y salida con contracción (180 ms) */
export const listItem: Variants = {
  initial: { opacity: 0, y: -6, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.2, ease: EASE.out } },
  exit: { opacity: 0, scale: 0.94, transition: { duration: DURATION.quick, ease: EASE.inOut } },
}

/** Error de formulario: retroalimentación suave (180 ms) */
export const shake = {
  x: [0, -5, 5, -3, 3, 0],
  transition: { duration: DURATION.quick },
}

/** Elevación al pasar el cursor / seleccionar tarjeta */
export const liftHover = { y: -3, transition: SPRING.snappy }
export const pressTap = { scale: 0.97, transition: { duration: DURATION.press } }

// ───────────────────────── Cambio de pantalla en 3D (estilo juguete) ─────────────────────────

/**
 * Cómo se llega a la pantalla nueva:
 * - `side`: a otra sección del menú (gira como un cubo hacia el lado `dir`).
 * - `in`: más adentro (abrir un detalle: sale de la pantalla como una tarjeta que salta).
 * - `out`: de vuelta hacia afuera (la tarjeta se guarda).
 */
export interface PageTurn {
  kind: 'side' | 'in' | 'out'
  dir: 1 | -1
}

/** Rebote alegre, pero corto: la pantalla se puede usar enseguida. */
const TOY_SPRING = { type: 'spring', stiffness: 300, damping: 19, mass: 0.9 } satisfies Transition
const FADE_IN = { duration: 0.16, ease: 'linear' } satisfies Transition
const EXIT = { duration: 0.17, ease: EASE.inOut } satisfies Transition

export const page3dVariants: Variants = {
  initial: ({ kind, dir }: PageTurn) =>
    kind === 'side'
      ? { opacity: 0, rotateY: dir * 38, x: `${dir * 18}%`, scale: 0.9 }
      : kind === 'in'
        ? { opacity: 0, rotateX: 16, y: 48, scale: 0.84 }
        : { opacity: 0, rotateX: -10, y: -24, scale: 1.06 },
  animate: {
    opacity: 1,
    rotateY: 0,
    rotateX: 0,
    x: '0%',
    y: 0,
    scale: 1,
    transition: { default: TOY_SPRING, opacity: FADE_IN },
  },
  exit: ({ kind, dir }: PageTurn) =>
    kind === 'side'
      ? { opacity: 0, rotateY: dir * -38, x: `${dir * -18}%`, scale: 0.9, transition: EXIT }
      : kind === 'in'
        ? { opacity: 0, scale: 0.92, y: -16, transition: EXIT }
        : { opacity: 0, rotateX: 14, y: 40, scale: 0.86, transition: EXIT },
}

/** Sin 3D (preferencia o equipo modesto): el desvanecimiento de siempre. */
export const pageFlatVariants: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE.out } },
  exit: { opacity: 0, transition: { duration: 0.12 } },
}
