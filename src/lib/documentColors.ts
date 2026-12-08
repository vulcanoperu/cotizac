import type { DocumentColor } from '@/types/domain'

/**
 * Colores para el documento comercial (vista previa y PDF).
 * `main` tiene contraste ≥ 4.5:1 con blanco y con su `soft` (texto sobre ambos).
 * Son colores del documento (siempre blanco), no tokens de la interfaz.
 */
export const DOCUMENT_COLORS = ['violet', 'blue', 'green', 'amber', 'red', 'slate'] as const satisfies readonly DocumentColor[]

export const DEFAULT_DOCUMENT_COLOR: DocumentColor = 'violet'

export interface DocumentPalette {
  label: string
  main: string
  soft: string
}

export const DOCUMENT_PALETTE: Record<DocumentColor, DocumentPalette> = {
  violet: { label: 'Morado', main: '#6854D9', soft: '#F3F0FE' },
  blue: { label: 'Azul', main: '#2563C9', soft: '#EAF1FC' },
  green: { label: 'Verde', main: '#0F7A53', soft: '#E6F4EE' },
  amber: { label: 'Naranja', main: '#A64B06', soft: '#FDF1E4' },
  red: { label: 'Rojo', main: '#C2362F', soft: '#FCEBEA' },
  slate: { label: 'Gris oscuro', main: '#3F4660', soft: '#EEEFF4' },
}

export function isDocumentColor(v: unknown): v is DocumentColor {
  return typeof v === 'string' && (DOCUMENT_COLORS as readonly string[]).includes(v)
}

/** Paleta segura: datos antiguos sin color (o inválidos) usan el morado. */
export function documentPalette(color: unknown): DocumentPalette {
  return DOCUMENT_PALETTE[isDocumentColor(color) ? color : DEFAULT_DOCUMENT_COLOR]
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
