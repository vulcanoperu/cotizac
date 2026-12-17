import { m } from 'motion/react'
import { ChevronRight, CircleHelp, CreditCard, FileText, Palette, ShieldCheck, Store, UserRound } from 'lucide-react'
import { staggerContainer } from '@/components/motion/tokens'
import { PageHeader } from '@/components/navigation/PageHeader'
import { CardLink } from '@/components/ui/Card'
import { useProfile } from './hooks'

const SECTIONS = [
  { to: '/configuracion/negocio', Icon: Store, title: 'Mi negocio', desc: 'Nombre, RUC, logotipo y datos de pago' },
  { to: '/configuracion/cotizaciones', Icon: FileText, title: 'Mis cotizaciones', desc: 'Moneda, IGV, numeración y condiciones' },
  { to: '/configuracion/cuenta', Icon: UserRound, title: 'Mi cuenta', desc: 'Tu nombre, correo y cerrar sesión' },
  { to: '/configuracion/apariencia', Icon: Palette, title: 'Apariencia y accesibilidad', desc: 'Tema, color, tamaño de texto y animaciones' },
  { to: '/mi-plan', Icon: CreditCard, title: 'Mi plan', desc: 'Consumo, vencimiento y renovación' },
  { to: '/ayuda', Icon: CircleHelp, title: 'Ayuda', desc: 'Preguntas frecuentes' },
]

const ADMIN_SECTION = { to: '/admin', Icon: ShieldCheck, title: 'Administración', desc: 'Cuentas de tus clientes y sus planes' }

export default function SettingsPage() {
  const { data: profile } = useProfile()
  const sections = profile?.isAdmin ? [...SECTIONS, ADMIN_SECTION] : SECTIONS
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Configuración" description="Ajusta Cotiza a la medida de tu negocio." />
      <m.ul variants={staggerContainer} initial="initial" animate="animate" className="flex flex-col gap-3">
        {sections.map(({ to, Icon, title, desc }) => (
          <li key={to}>
            <CardLink to={to} className="flex items-center gap-4 p-4 sm:p-5">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold text-ink">{title}</span>
                <span className="block text-ink-2">{desc}</span>
              </span>
              <ChevronRight className="size-5 text-ink-3" aria-hidden="true" />
            </CardLink>
          </li>
        ))}
      </m.ul>

    </div>
  )
}
