/**
 * Fechas en zona horaria America/Lima (UTC−5, sin horario de verano).
 * Los períodos comerciales (mes, año) se calculan SIEMPRE en hora de Lima.
 */

export const LIMA_TZ = 'America/Lima'

const partsFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: LIMA_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** YYYY-MM-DD de un instante, en hora de Lima */
export function limaDateKey(date: Date | string = new Date()): string {
  return partsFmt.format(typeof date === 'string' ? new Date(date) : date)
}

export function limaYearMonth(date: Date | string = new Date()): { year: number; month: number } {
  const [y, m] = limaDateKey(date).split('-')
  return { year: Number(y), month: Number(m) }
}

export type PeriodKey = 'this-month' | 'last-month' | 'this-year' | 'last-year'

export const PERIOD_LABEL: Record<PeriodKey, string> = {
  'this-month': 'Este mes',
  'last-month': 'Mes anterior',
  'this-year': 'Este año',
  'last-year': 'Año anterior',
}

/** Rango [desde, hasta) como claves YYYY-MM-DD en hora de Lima */
export function periodRange(period: PeriodKey, now: Date = new Date()): { from: string; to: string } {
  const { year, month } = limaYearMonth(now)
  const pad = (n: number) => String(n).padStart(2, '0')
  const ym = (y: number, m: number) => `${y}-${pad(m)}-01`
  switch (period) {
    case 'this-month':
      return { from: ym(year, month), to: month === 12 ? ym(year + 1, 1) : ym(year, month + 1) }
    case 'last-month': {
      const y = month === 1 ? year - 1 : year
      const m = month === 1 ? 12 : month - 1
      return { from: ym(y, m), to: ym(year, month) }
    }
    case 'this-year':
      return { from: ym(year, 1), to: ym(year + 1, 1) }
    case 'last-year':
      return { from: ym(year - 1, 1), to: ym(year, 1) }
  }
}

export function inPeriod(dateKey: string, period: PeriodKey, now?: Date): boolean {
  const { from, to } = periodRange(period, now)
  return dateKey >= from && dateKey < to
}

export function addDays(dateKey: string, days: number): string {
  const d = new Date(`${dateKey}T12:00:00-05:00`)
  d.setUTCDate(d.getUTCDate() + days)
  return limaDateKey(d)
}

const longFmt = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: LIMA_TZ })
const shortFmt = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: LIMA_TZ })
const dayMonthFmt = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: LIMA_TZ })

function keyToDate(dateKey: string): Date {
  return new Date(`${dateKey}T12:00:00-05:00`)
}

export function formatDateLong(dateKey: string): string {
  return longFmt.format(keyToDate(dateKey))
}

export function formatDateShort(dateKey: string): string {
  return shortFmt.format(keyToDate(dateKey)).replace('.', '')
}

export function formatDayMonth(dateKey: string): string {
  return dayMonthFmt.format(keyToDate(dateKey)).replace('.', '')
}

/** Saludo según la hora de Lima */
export function greetingForNow(now: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: LIMA_TZ }).format(now),
  )
  if (hour < 12) return 'Buenos días'
  if (hour < 19) return 'Buenas tardes'
  return 'Buenas noches'
}
