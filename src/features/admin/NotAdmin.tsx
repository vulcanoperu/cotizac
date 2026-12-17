import { ShieldAlert } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'

/** Para quien no es administrador: sin detalles del panel. */
export function NotAdmin() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center rounded-card border border-line bg-surface px-6 py-10 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-warning-soft text-warning-ink">
        <ShieldAlert className="size-7" aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-xl font-bold text-ink">Esta sección es solo para administradores</h1>
      <p className="mt-2 text-ink-2">Si crees que deberías tener acceso, pídeselo a quien administra Cotiza.</p>
      <ButtonLink to="/" className="mt-6">
        Ir al inicio
      </ButtonLink>
    </div>
  )
}
