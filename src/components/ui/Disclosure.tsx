import { AnimatePresence, m } from 'motion/react'
import { ChevronDown } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { DURATION, EASE } from '@/components/motion/tokens'
import { cn } from '@/utils/cn'

interface DisclosureProps {
  label: string
  description?: string
  children: ReactNode
  defaultOpen?: boolean
  className?: string
  icon?: ReactNode
}

/** Divulgación progresiva: “Más opciones”. El contenido no se monta hasta abrirse. */
export function Disclosure({ label, description, children, defaultOpen = false, className, icon }: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  return (
    <div className={cn('rounded-[20px] border border-line bg-surface', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-14 w-full items-center gap-3 rounded-[20px] px-4 py-3 text-left font-semibold text-ink hover:bg-surface-2"
      >
        {icon && <span className="text-primary">{icon}</span>}
        <span className="flex-1">
          {label}
          {description && <span className="block text-[0.9375rem] font-normal text-ink-2">{description}</span>}
        </span>
        <m.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: DURATION.quick }}>
          <ChevronDown className="size-5 text-ink-2" aria-hidden="true" />
        </m.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <m.div
            id={id}
            key="content"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: DURATION.base, ease: EASE.out }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-5 px-4 pt-1 pb-5">{children}</div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}
