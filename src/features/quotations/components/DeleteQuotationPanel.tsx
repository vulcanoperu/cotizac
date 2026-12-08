import { m } from 'motion/react'
import { Trash2, TriangleAlert, X } from 'lucide-react'
import { listItem } from '@/components/motion/tokens'
import { Button } from '@/components/ui/Button'
import { useQuotationNumbering } from '@/features/settings/hooks'
import type { Quotation } from '@/types/domain'
import { useHasLaterQuotations } from '../hooks'

/**
 * Confirmación en la misma página (sin modal) antes de eliminar una cotización.
 * Explica qué pasa con la numeración: si es la última emitida, su número se vuelve
 * a usar; si no, queda libre (las siguientes conservan el suyo).
 */
export function DeleteQuotationPanel({ q, loading, onConfirm, onCancel }: { q: Quotation; loading: boolean; onConfirm: () => void; onCancel: () => void }) {
  const isDraft = q.status === 'draft'
  const later = useHasLaterQuotations(q.numberSeq, !isDraft)
  const counter = useQuotationNumbering()
  const name = isDraft ? 'este borrador' : `la cotización ${q.number}`

  let numbering: string
  if (isDraft) numbering = 'Los borradores no tienen número: la numeración no cambia.'
  else if (later.data === undefined || counter.data === undefined) numbering = 'Revisando la numeración…'
  else if (later.data) numbering = `El número ${q.number} quedará sin usar. Las cotizaciones siguientes conservan su número, porque quizá ya las enviaste.`
  // El número inicial elegido en Configuración es un piso: la numeración no baja de él.
  else if (q.numberSeq !== null && q.numberSeq < counter.data.startNumber)
    numbering = `El número ${q.number} quedará sin usar. Tu numeración sigue desde el número inicial que elegiste (${counter.data.startNumber}).`
  else numbering = `Es la última que emitiste: tu próxima cotización usará el número ${q.number}.`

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
        <strong className="font-bold">¿Eliminar {name}?</strong>
      </p>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-12 text-[0.9375rem] text-ink-2">
        <li aria-live="polite">{numbering}</li>
        <li>No se puede deshacer.{!isDraft && ' No devuelve el cupo de cotizaciones del mes.'}</li>
      </ul>
      <div className="mt-3 flex flex-col gap-2">
        <Button variant="danger" size="md" block data-sound="trash" loading={loading} icon={<Trash2 className="size-5" aria-hidden="true" />} onClick={onConfirm}>
          Sí, eliminar
        </Button>
        <Button variant="ghost" size="md" block icon={<X className="size-5" aria-hidden="true" />} onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </m.div>
  )
}
