import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { BrandMark } from '@/components/navigation/BrandMark'
import { LEGAL } from './legalInfo'

/** Página pública de texto legal: se lee sin iniciar sesión (la revisa Google y cualquier visitante). */
export function LegalLayout({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="rounded-xl" aria-label="Ir a Cotiza">
            <BrandMark size="sm" />
          </Link>
          <Link to="/" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 font-semibold text-primary hover:bg-primary-soft">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Volver a Cotiza
          </Link>
        </div>
      </header>
      <main id="contenido" className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="text-[1.75rem] leading-tight font-extrabold tracking-tight text-ink sm:text-[2.25rem]">{title}</h1>
        <p className="mt-2 text-[0.9375rem] text-ink-2">Última actualización: {LEGAL.updated}</p>
        <div className="mt-6 text-[1.0625rem] leading-relaxed text-ink">{intro}</div>
        <div className="mt-8 flex flex-col gap-8">{children}</div>
        <nav aria-label="Páginas legales" className="mt-12 flex flex-wrap gap-2 border-t border-line pt-6">
          <LegalLinks />
        </nav>
      </main>
    </div>
  )
}

/** Una sección numerada con su título. */
export function LegalSection({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`seccion-${n}`}>
      <h2 id={`seccion-${n}`} className="text-xl font-bold text-ink">
        {n}. {title}
      </h2>
      <div className="mt-3 flex flex-col gap-3 leading-relaxed text-ink [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">{children}</div>
    </section>
  )
}

/** Correo de contacto como enlace (mientras no esté definido, no se muestra uno inventado). */
export function ContactEmail() {
  if (!LEGAL.contactEmail) return <>nuestro correo de contacto, que publicaremos aquí muy pronto</>
  return (
    <a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold break-all text-primary underline underline-offset-2">
      {LEGAL.contactEmail}
    </a>
  )
}

/** Enlaces a Privacidad y Condiciones (pantallas de acceso, pie de la app y páginas legales). */
export function LegalLinks({ className = '' }: { className?: string }) {
  const link = 'inline-flex min-h-11 items-center rounded-lg px-3 text-[0.9375rem] font-medium text-ink-2 hover:bg-surface-2 hover:text-ink'
  return (
    <span className={`flex flex-wrap items-center justify-center ${className}`}>
      <Link to="/privacidad" className={link}>
        Privacidad
      </Link>
      <Link to="/terminos" className={link}>
        Condiciones del servicio
      </Link>
    </span>
  )
}
