import { Home } from 'lucide-react'
import { isRouteErrorResponse, useRouteError } from 'react-router'
import { SearchEmptyArt, CloudOffArt } from '@/components/illustrations/Illustrations'
import { ButtonLink } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'

export function RouteLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-primary">
      <Spinner className="size-8" label="Cargando pantalla" />
    </div>
  )
}

export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-12 text-center">
      <div className="w-40">
        <SearchEmptyArt />
      </div>
      <h1 className="mt-4 text-3xl font-extrabold text-ink">No encontramos esta página</h1>
      <p className="mt-2 text-ink-2">Puede que el enlace esté incompleto. Volvamos a un lugar conocido.</p>
      <ButtonLink to="/" className="mt-6" icon={<Home className="size-5" aria-hidden="true" />}>
        Ir al inicio
      </ButtonLink>
    </div>
  )
}

/** Error de ruta: mensaje amable, sin detalles técnicos. */
export function RouteError() {
  const error = useRouteError()
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />
  if (import.meta.env.DEV) console.error(error)
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="w-36">
        <CloudOffArt />
      </div>
      <h1 className="mt-4 text-2xl font-extrabold text-ink">Algo no salió como esperábamos</h1>
      <p className="mt-2 text-ink-2">Recarga la página. Tu información guardada sigue a salvo.</p>
      <ButtonLink to="/" reloadDocument className="mt-6">
        Volver al inicio
      </ButtonLink>
    </div>
  )
}

/** La app se compiló sin la URL o la clave pública de Supabase. */
export function SetupNeededPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-6 text-center">
      <div className="w-36">
        <CloudOffArt />
      </div>
      <h1 className="mt-4 text-2xl font-extrabold text-ink">Falta conectar la base de datos</h1>
      <p className="mt-2 text-ink-2">
        Crea el archivo <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[0.9375rem]">.env.local</code> con la URL y la clave pública de tu
        proyecto de Supabase y vuelve a iniciar la app. Los pasos están en <span className="font-semibold">docs/supabase-setup.md</span>.
      </p>
    </main>
  )
}
