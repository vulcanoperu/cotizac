import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/utils/cn'

interface PageHeaderProps {
  title: string
  description?: ReactNode
  back?: { to: string; label: string }
  action?: ReactNode
  className?: string
}

/** Encabezado de página: título claro, “volver” visible y una acción principal. */
export function PageHeader({ title, description, back, action, className }: PageHeaderProps) {
  return (
    <header className={cn('mb-6 sm:mb-8', className)}>
      {back && (
        <Link
          to={back.to}
          className="-ml-2 mb-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-2 font-semibold text-primary hover:bg-primary-softer"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[1.875rem] leading-tight font-extrabold tracking-tight text-ink sm:text-display">{title}</h1>
          {description && <div className="mt-2 text-ink-2 sm:text-lg">{description}</div>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </header>
  )
}
