/**
 * Color principal de la interfaz (preferencia de este dispositivo).
 * El morado es el de `src/styles/index.css`; los demás sustituyen solo los
 * tokens `--c-primary*` (claro y oscuro), así que todos los componentes que
 * usan `bg-primary`, `text-primary-ink`, el anillo de foco… cambian solos.
 *
 * Contraste comprobado en tests/unit/app-colors.test.ts:
 * texto sobre `primary` (≥ 4.5:1), `primary` sobre la superficie y `primary-ink` sobre `primary-soft`.
 */
export const APP_COLORS = ['violet', 'blue', 'teal', 'green', 'rose', 'slate'] as const
export type AppColor = (typeof APP_COLORS)[number]

export const DEFAULT_APP_COLOR: AppColor = 'violet'

export interface AppColorTokens {
  primary: string
  primaryStrong: string
  primarySoft: string
  primarySofter: string
  onPrimary: string
  primaryInk: string
}

export interface AppColorPalette {
  label: string
  light: AppColorTokens
  dark: AppColorTokens
}

export const APP_PALETTE: Record<AppColor, AppColorPalette> = {
  violet: {
    label: 'Morado',
    light: { primary: '#6854d9', primaryStrong: '#5442c4', primarySoft: '#eeebfc', primarySofter: '#f6f4fe', onPrimary: '#ffffff', primaryInk: '#4b38b8' },
    dark: { primary: '#9a8cf5', primaryStrong: '#b3a8ff', primarySoft: '#2c2852', primarySofter: '#221f3f', onPrimary: '#15132b', primaryInk: '#c9c0ff' },
  },
  blue: {
    label: 'Azul',
    light: { primary: '#2563c9', primaryStrong: '#1d4fa3', primarySoft: '#e7eefb', primarySofter: '#f3f7fe', onPrimary: '#ffffff', primaryInk: '#1b4690' },
    dark: { primary: '#8ab4ff', primaryStrong: '#a9c7ff', primarySoft: '#1d2a45', primarySofter: '#18223a', onPrimary: '#0f1a30', primaryInk: '#c2d6ff' },
  },
  teal: {
    label: 'Turquesa',
    light: { primary: '#0e7490', primaryStrong: '#0b5f76', primarySoft: '#e0f2f6', primarySofter: '#f0f9fb', onPrimary: '#ffffff', primaryInk: '#0a5568' },
    dark: { primary: '#5ccfe6', primaryStrong: '#85dcee', primarySoft: '#163640', primarySofter: '#122c34', onPrimary: '#08232b', primaryInk: '#a3e6f3' },
  },
  green: {
    label: 'Verde',
    light: { primary: '#0f7a53', primaryStrong: '#0b6343', primarySoft: '#e3f5ec', primarySofter: '#f1faf5', onPrimary: '#ffffff', primaryInk: '#0b5c3e' },
    dark: { primary: '#5fd3a6', primaryStrong: '#84e0bc', primarySoft: '#173a2e', primarySofter: '#132f26', onPrimary: '#0b2219', primaryInk: '#9be9c9' },
  },
  rose: {
    label: 'Rosado',
    light: { primary: '#be2f6a', primaryStrong: '#a2255a', primarySoft: '#fbe9f0', primarySofter: '#fdf4f8', onPrimary: '#ffffff', primaryInk: '#8f1f4f' },
    dark: { primary: '#ff8fb8', primaryStrong: '#ffadcb', primarySoft: '#43202f', primarySofter: '#371a27', onPrimary: '#2b0d1a', primaryInk: '#ffbfd5' },
  },
  slate: {
    label: 'Gris oscuro',
    light: { primary: '#475069', primaryStrong: '#363d52', primarySoft: '#eceef3', primarySofter: '#f5f6f9', onPrimary: '#ffffff', primaryInk: '#353b4f' },
    dark: { primary: '#b4bbd0', primaryStrong: '#cbd0e0', primarySoft: '#2c3142', primarySofter: '#242838', onPrimary: '#161925', primaryInk: '#d6dae6' },
  },
}

export function isAppColor(v: unknown): v is AppColor {
  return typeof v === 'string' && (APP_COLORS as readonly string[]).includes(v)
}

const CSS_VARS: Record<keyof AppColorTokens, string> = {
  primary: '--c-primary',
  primaryStrong: '--c-primary-strong',
  primarySoft: '--c-primary-soft',
  primarySofter: '--c-primary-softer',
  onPrimary: '--c-on-primary',
  primaryInk: '--c-primary-ink',
}

/**
 * Aplica el color en `<html>`. El morado no escribe nada: deja que mande la hoja
 * de estilos (así el CSS sigue siendo la fuente de los tokens por defecto).
 */
export function applyAppColor(root: HTMLElement, color: unknown, dark: boolean): void {
  const c = isAppColor(color) ? color : DEFAULT_APP_COLOR
  const tokens = APP_PALETTE[c][dark ? 'dark' : 'light']
  for (const [key, cssVar] of Object.entries(CSS_VARS) as [keyof AppColorTokens, string][]) {
    if (c === DEFAULT_APP_COLOR) root.style.removeProperty(cssVar)
    else root.style.setProperty(cssVar, tokens[key])
  }
  root.dataset.appColor = c
}
