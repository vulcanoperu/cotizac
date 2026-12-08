import { m } from 'motion/react'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { listItem } from '@/components/motion/tokens'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatMoney } from '@/lib/currency/format'
import { formatDateShort } from '@/lib/dates'
import type { QuotationRow } from '@/services/api'

/**
 * Fila de cotización fácil de escanear: cliente, número, fecha, estado, importe.
 * Móvil: nombre + importe arriba, número/fecha + estado abajo.
 */
export function QuotationListItem({ q, hideClient }: { q: QuotationRow; hideClient?: boolean }) {
  const title = hideClient ? (q.number ?? 'Borrador') : q.clientName
  const amount = formatMoney(q.total, q.currency)
  const meta = `${hideClient ? '' : `${q.number ?? 'Borrador'} · `}${formatDateShort(q.issueDate)}${q.archived ? ' · Archivada' : ''}`
  return (
    <m.li variants={listItem} initial="initial" animate="animate" exit="exit" layout="position">
      <Link
        to={`/cotizaciones/${q.id}`}
        className="group flex items-center gap-3 rounded-[20px] border border-line/80 bg-surface p-4 shadow-hair transition-[box-shadow,border-color] hover:border-line-strong hover:shadow-soft sm:gap-4"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 truncate text-[1.0625rem] font-bold text-ink">{title}</p>
            <p className="tabular shrink-0 text-[1.0625rem] font-extrabold text-ink sm:hidden">{amount}</p>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
            <p className="truncate text-[0.9375rem] text-ink-2">{meta}</p>
            <span className="sm:hidden">
              <StatusBadge status={q.status} />
            </span>
          </div>
        </div>
        <span className="hidden sm:block">
          <StatusBadge status={q.status} />
        </span>
        <p className="tabular hidden min-w-[7.5rem] text-right text-lg font-extrabold text-ink sm:block">{amount}</p>
        <ChevronRight className="size-5 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        <span className="sr-only">Ver detalle</span>
      </Link>
    </m.li>
  )
}
