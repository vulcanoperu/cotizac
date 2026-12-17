import { describe, expect, it } from 'vitest'
import { APP_COLORS, APP_PALETTE, applyAppColor, deriveCustomAppColor, type AppColorTokens } from '@/lib/appColors'
import { hexToHsl, hslToHex, normalizeHex } from '@/lib/color'
import { hexToRgb } from '@/lib/documentColors'

/** Contraste WCAG 2.x entre dos colores hex (cálculo propio de la prueba, independiente de src/lib/color.ts). */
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

function expectReadable(t: AppColorTokens, surface: string) {
  expect(contrast(t.onPrimary, t.primary)).toBeGreaterThanOrEqual(4.5)
  expect(contrast(t.onPrimary, t.primaryStrong)).toBeGreaterThanOrEqual(4.5)
  expect(contrast(t.primary, surface)).toBeGreaterThanOrEqual(4.5)
  expect(contrast(t.primaryInk, t.primarySoft)).toBeGreaterThanOrEqual(4.5)
  expect(contrast(t.primary, t.primarySoft)).toBeGreaterThanOrEqual(3)
}

describe('color de la app', () => {
  it.each(APP_COLORS)('%s claro: texto legible sobre el botón, sobre la superficie y sobre el fondo suave', (c) => {
    expectReadable(APP_PALETTE[c].light, LIGHT_SURFACE)
  })

  it.each(APP_COLORS)('%s oscuro: texto legible sobre el botón, sobre la superficie y sobre el fondo suave', (c) => {
    expectReadable(APP_PALETTE[c].dark, DARK_SURFACE)
  })

  it('aplica los tokens del tema activo y el morado vuelve a la hoja de estilos', () => {
    const root = document.createElement('div')
    applyAppColor(root, 'green', null, false)
    expect(root.style.getPropertyValue('--c-primary')).toBe(APP_PALETTE.green.light.primary)
    applyAppColor(root, 'green', null, true)
    expect(root.style.getPropertyValue('--c-primary')).toBe(APP_PALETTE.green.dark.primary)
    expect(root.dataset.appColor).toBe('green')
    applyAppColor(root, 'violet', null, false)
    expect(root.style.getPropertyValue('--c-primary')).toBe('')
    applyAppColor(root, 'fucsia', null, false)
    expect(root.dataset.appColor).toBe('violet')
  })

  it('personalizado: aplica los tonos calculados del color propio', () => {
    const root = document.createElement('div')
    applyAppColor(root, 'custom', '#1565c0', false)
    expect(root.style.getPropertyValue('--c-primary')).toBe('#1565c0')
    expect(root.dataset.appColor).toBe('custom')
    applyAppColor(root, 'custom', '#1565c0', true)
    expect(root.style.getPropertyValue('--c-primary')).toBe(deriveCustomAppColor('#1565c0').dark.primary)
  })
})

describe('color personalizado', () => {
  // Barrido de tonos, saturaciones y luminosidades, más casos extremos
  const samples = ['#ffffff', '#000000', '#ffff00', '#00ff00', '#00ffff', '#e91e63', '#808080', '#7f7f00']
  for (let h = 0; h < 360; h += 30) for (const s of [0, 45, 100]) for (const l of [4, 20, 40, 55, 70, 85, 97]) samples.push(hslToHex({ h, s, l }))

  it.each(samples)('%s: todos los tonos son legibles en claro y en oscuro', (hex) => {
    const c = deriveCustomAppColor(hex)
    expectReadable(c.light, LIGHT_SURFACE)
    expectReadable(c.dark, DARK_SURFACE)
  })

  it('un color que ya se lee bien se usa tal cual', () => {
    const c = deriveCustomAppColor('#1565C0')
    expect(c.light.primary).toBe('#1565c0')
    expect(c.adjusted).toBe(false)
  })

  it('un color muy claro se oscurece lo justo y conserva su tono', () => {
    const c = deriveCustomAppColor('#ffeb3b')
    expect(c.adjusted).toBe(true)
    expect(c.light.primary).not.toBe('#ffeb3b')
    expect(Math.abs(hexToHsl(c.light.primary).h - hexToHsl('#ffeb3b').h)).toBeLessThan(6)
    // "lo justo": un punto más claro ya no se leería
    const { h, s, l } = hexToHsl(c.light.primary)
    expect(contrast(hslToHex({ h, s, l: l + 2 }), LIGHT_SURFACE)).toBeLessThan(4.6)
  })

  it('datos guardados inválidos usan el color inicial', () => {
    expect(deriveCustomAppColor('rojo')).toEqual(deriveCustomAppColor('#e91e63'))
    expect(deriveCustomAppColor(undefined)).toEqual(deriveCustomAppColor('#e91e63'))
  })
})

describe('códigos de color', () => {
  it.each([
    ['#E91E63', '#e91e63'],
    ['e91e63', '#e91e63'],
    [' #abc ', '#aabbcc'],
    ['#12345', null],
    ['#ggg000', null],
    ['', null],
  ])('%j → %j', (input, out) => {
    expect(normalizeHex(input)).toBe(out)
  })

  it('hex → HSL → hex conserva el color', () => {
    for (const hex of ['#e91e63', '#1565c0', '#000000', '#ffffff', '#7f7f00', '#0e7490']) expect(hslToHex(hexToHsl(hex))).toBe(hex)
  })
})
