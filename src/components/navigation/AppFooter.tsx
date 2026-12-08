import { Link } from 'react-router'
import { limaYearMonth } from '@/lib/dates'
import { BrandMark } from './BrandMark'

const LINKS = [
  { to: '/ayuda', label: 'Ayuda' },
  { to: '/configuracion', label: 'Configuración' },
  { to: '/mi-plan', label: 'Mi plan' },
  { to: '/privacidad', label: 'Privacidad' },
  { to: '/terminos', label: 'Condiciones' },
]

/**
 * Pie de página de la app. En móvil deja espacio para la barra inferior fija.
 * No se muestra en el asistente de cotización (tiene su propia barra fija).
 */
export function AppFooter() {
  const { year } = limaYearMonth()
  return (
    <footer className="border-t border-line bg-surface/70 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-6 text-center sm:px-6 md:flex-row md:justify-between md:gap-6 md:text-left">
        <div className="flex flex-col items-center gap-1 md:flex-row md:gap-3">
          <BrandMark variant="line" size="sm" />
          <p className="text-sm text-ink-2">Cotizaciones claras para tu negocio.</p>
        </div>
        <nav aria-label="Pie de página">
          <ul className="flex flex-wrap items-center justify-center gap-x-1">
            {LINKS.map(({ to, label }) => (
              <li key={to}>
                <Link to={to} className="inline-flex min-h-11 items-center rounded-lg px-3 text-[0.9375rem] font-medium text-ink-2 hover:bg-surface-2 hover:text-ink">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="text-sm text-ink-2">© {year} Cotiza</p>
      </div>
    </footer>
  )
}
