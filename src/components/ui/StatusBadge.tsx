import type { QuotationStatus } from '@/types/domain'
import { cn } from '@/utils/cn'
import { STATUS_META } from './status-meta'

export function StatusBadge({ status, className }: { status: QuotationStatus; className?: string }) {
  const meta = STATUS_META[status]
  return (
    <span
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-chip px-3 text-sm font-semibold whitespace-nowrap ring-1 ring-inset',
        meta.className,
        className,
      )}
    >
      <meta.Icon className="size-4" aria-hidden="true" strokeWidth={2.4} />
      {meta.label}
    </span>
  )
}
