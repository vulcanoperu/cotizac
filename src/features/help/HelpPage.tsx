import { m } from 'motion/react'
import { ArrowRight, CircleHelp } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { SearchField } from '@/components/forms/SearchField'
import { cardEnter, staggerContainer } from '@/components/motion/tokens'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Disclosure } from '@/components/ui/Disclosure'
import { searchFaq } from './faq'

/** Ayuda: preguntas frecuentes por tema, con buscador (sin tildes ni mayúsculas). */
export default function HelpPage() {
  const [query, setQuery] = useState('')
  const groups = searchFaq(query)
  const total = groups.reduce((n, g) => n + g.items.length, 0)

  return (
    <m.div variants={staggerContainer} initial="initial" animate="animate" className="mx-auto max-w-3xl">
      <PageHeader title="Ayuda" description="Preguntas frecuentes sobre Cotiza." />

      <m.div variants={cardEnter}>
        <SearchField label="Buscar en la ayuda" placeholder="Escribe tu duda, por ejemplo: numeración" value={query} onChange={setQuery} debounceMs={150} />
        <p className="sr-only" aria-live="polite">
          {query.trim() ? `${total} ${total === 1 ? 'pregunta encontrada' : 'preguntas encontradas'}` : ''}
        </p>
      </m.div>

      {groups.length === 0 ? (
        <m.div variants={cardEnter} className="mt-8 flex flex-col items-center gap-2 rounded-card border border-dashed border-line-strong p-8 text-center">
          <CircleHelp className="size-10 text-primary" aria-hidden="true" />
          <p className="text-lg font-bold text-ink">No encontramos esa pregunta</p>
          <p className="text-ink-2">Prueba con otras palabras, como "IGV", "eliminar" o "logotipo".</p>
        </m.div>
      ) : (
        groups.map((g) => (
          <m.section key={g.id} variants={cardEnter} aria-labelledby={`ayuda-${g.id}`} className="mt-8">
            <h2 id={`ayuda-${g.id}`} className="mb-3 text-lg font-bold text-ink">
              {g.title}
            </h2>
            <ul className="flex flex-col gap-2">
              {g.items.map((f) => (
                <li key={f.q}>
                  {/* Al buscar, las preguntas encontradas se muestran abiertas. */}
                  <Disclosure key={query.trim() ? 'abierta' : 'cerrada'} label={f.q} defaultOpen={Boolean(query.trim())}>
                    <div className="flex flex-col gap-2 text-ink-2">
                      {f.a.map((p) => (
                        <p key={p}>{p}</p>
                      ))}
                    </div>
                    {f.link && (
                      <Link to={f.link.to} className="-ml-2 inline-flex min-h-11 items-center gap-2 self-start rounded-xl px-2 font-semibold text-primary hover:bg-primary-softer">
                        {f.link.label}
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </Link>
                    )}
                  </Disclosure>
                </li>
              ))}
            </ul>
          </m.section>
        ))
      )}
    </m.div>
  )
}
