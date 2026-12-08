import { Search, X } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { cn } from '@/utils/cn'
import { controlClass } from './Field'

interface SearchFieldProps {
  label: string
  placeholder?: string
  value: string
  onChange: (value: string) => void
  debounceMs?: number
  className?: string
  autoFocus?: boolean
}

/** Buscador con espera (debounce) para no disparar una consulta por cada tecla. */
export function SearchField({ label, placeholder, value, onChange, debounceMs = 250, className, autoFocus }: SearchFieldProps) {
  const id = useId()
  const [local, setLocal] = useState(value)
  const [prevValue, setPrevValue] = useState(value)
  // Estado derivado: si el valor externo cambia (p. ej. “Quitar filtros”), se sincroniza.
  if (value !== prevValue) {
    setPrevValue(value)
    setLocal(value)
  }

  useEffect(() => {
    if (local === value) return
    const t = window.setTimeout(() => onChange(local), debounceMs)
    return () => window.clearTimeout(t)
  }, [local, value, onChange, debounceMs])

  return (
    <div className={cn('relative', className)} role="search">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-2" aria-hidden="true" />
      <input
        id={id}
        type="search"
        value={local}
        autoFocus={autoFocus}
        placeholder={placeholder ?? label}
        onChange={(e) => setLocal(e.target.value)}
        className={cn(controlClass, 'h-14 border-line-strong pr-14 pl-12 [&::-webkit-search-cancel-button]:hidden')}
      />
      {local && (
        <button
          type="button"
          onClick={() => {
            setLocal('')
            onChange('')
          }}
          className="absolute top-1/2 right-2 flex size-11 -translate-y-1/2 items-center justify-center rounded-xl text-ink-2 hover:bg-surface-2 hover:text-ink"
          aria-label="Borrar búsqueda"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
