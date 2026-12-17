import { describe, expect, it } from 'vitest'
import { APP_COLORS, APP_PALETTE, applyAppColor } from '@/lib/appColors'
import { hexToRgb } from '@/lib/documentColors'

/** Contraste WCAG 2.x entre dos colores hex. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = hexToRgb(hex).map((v) => {
      const c = v / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

const LIGHT_SURFACE = '#ffffff'
const DARK_SURFACE = '#1b1e2c'

describe('color de la app', () => {
  it.each(APP_COLORS)('%s claro: texto legible sobre el botón, sobre la superficie y sobre el fondo suave', (c) => {
    const t = APP_PALETTE[c].light
    expect(contrast(t.onPrimary, t.primary)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t.onPrimary, t.primaryStrong)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t.primary, LIGHT_SURFACE)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t.primaryInk, t.primarySoft)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t.primary, t.primarySoft)).toBeGreaterThanOrEqual(3)
  })

  it.each(APP_COLORS)('%s oscuro: texto legible sobre el botón, sobre la superficie y sobre el fondo suave', (c) => {
    const t = APP_PALETTE[c].dark
    expect(contrast(t.onPrimary, t.primary)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t.onPrimary, t.primaryStrong)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t.primary, DARK_SURFACE)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t.primaryInk, t.primarySoft)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(t.primary, t.primarySoft)).toBeGreaterThanOrEqual(3)
  })

  it('aplica los tokens del tema activo y el morado vuelve a la hoja de estilos', () => {
    const root = document.createElement('div')
    applyAppColor(root, 'green', false)
    expect(root.style.getPropertyValue('--c-primary')).toBe(APP_PALETTE.green.light.primary)
    applyAppColor(root, 'green', true)
    expect(root.style.getPropertyValue('--c-primary')).toBe(APP_PALETTE.green.dark.primary)
    expect(root.dataset.appColor).toBe('green')
    applyAppColor(root, 'violet', false)
    expect(root.style.getPropertyValue('--c-primary')).toBe('')
    applyAppColor(root, 'fucsia', false)
    expect(root.dataset.appColor).toBe('violet')
  })
})
