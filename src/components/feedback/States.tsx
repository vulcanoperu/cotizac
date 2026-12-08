import { m } from 'motion/react'
import { RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { CloudOffArt } from '@/components/illustrations/Illustrations'
import { Button } from '@/components/ui/Button'
import { toUserError } from '@/lib/errors'
import { cardEnter } from '@/components/motion/tokens'

interface EmptyStateProps {
  art: ReactNode
  title: string
  description: string
  action?: ReactNode
}

/** Estado vacío amable: ilustración + mensaje + una acción útil. */
export function EmptyState({ art, title, description, action }: EmptyStateProps) {
  return (
    <m.div
      variants={cardEnter}
      initial="initial"
      animate="animate"
      className="flex flex-col items-center rounded-card border border-dashed border-line-strong bg-surface/70 px-6 py-10 text-center sm:py-14"
    >
      <div className="w-36 sm:w-44">{art}</div>
      <h2 className="mt-4 text-xl font-bold text-ink sm:text-2xl">{title}</h2>
      <p className="mt-2 max-w-md text-ink-2">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </m.div>
  )
}

/** Error amigable: nunca muestra mensajes técnicos. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { title, message } = toUserError(error)
  return (
    <div role="alert" className="flex flex-col items-center rounded-card border border-line bg-surface px-6 py-10 text-center">
      <div className="w-32">
        <CloudOffArt />
      </div>
      <h2 className="mt-3 text-xl font-bold text-ink">{title}</h2>
      <p className="mt-2 max-w-md text-ink-2">{message}</p>
      {onRetry && (
        <Button className="mt-6" variant="secondary" size="md" icon={<RefreshCw className="size-5" aria-hidden="true" />} onClick={onRetry}>
          Intentar otra vez
        </Button>
      )}
    </div>
  )
}
