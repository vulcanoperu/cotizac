import { m } from 'motion/react'
import { Trash2, TriangleAlert, X } from 'lucide-react'
import { listItem } from '@/components/motion/tokens'
import { Button } from '@/components/ui/Button'

/**
 * Confirmación en la misma página (sin modal) antes de eliminar algo para siempre.
 * `name` completa la pregunta: "¿Eliminar {name}?".
 */
export function ConfirmDeletePanel({ name, details, loading, onConfirm, onCancel }: { name: string; details: string[]; loading: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <m.div
      variants={listItem}
      initial="initial"
      animate="animate"
      exit="exit"
      role="group"
      aria-label={`Confirmar eliminación de ${name}`}
      className="rounded-2xl border-2 border-danger/40 bg-surface p-4 text-ink"
    >
      <p className="flex items-start gap-2">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden="true" />
        <strong className="font-bold break-words">¿Eliminar {name}?</strong>
      </p>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-12 text-[0.9375rem] text-ink-2">
        {details.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row-reverse">
        <Button variant="danger" size="md" data-sound="trash" loading={loading} icon={<Trash2 className="size-5" aria-hidden="true" />} onClick={onConfirm} className="sm:flex-1">
          Sí, eliminar
        </Button>
        <Button variant="ghost" size="md" icon={<X className="size-5" aria-hidden="true" />} onClick={onCancel} className="sm:flex-1">
          Cancelar
        </Button>
      </div>
    </m.div>
  )
}
