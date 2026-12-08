import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './Button'

interface PaginationProps {
  page: number
  pageSize: number
  total: number
  onPage: (page: number) => void
  label?: string
}

/** Paginación simple: anterior / siguiente con texto claro. */
export function Pagination({ page, pageSize, total, onPage, label = 'registros' }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (total <= pageSize) return null
  const from = (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <nav aria-label="Paginación" className="mt-6 flex flex-col items-center justify-between gap-3 sm:flex-row">
      <p className="text-[0.9375rem] text-ink-2" aria-live="polite">
        Mostrando <strong className="text-ink">{from}–{to}</strong> de <strong className="text-ink">{total}</strong> {label}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" size="md" icon={<ChevronLeft className="size-5" aria-hidden="true" />} disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Anterior
        </Button>
        <Button variant="secondary" size="md" iconRight={<ChevronRight className="size-5" aria-hidden="true" />} disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Siguiente
        </Button>
      </div>
    </nav>
  )
}
