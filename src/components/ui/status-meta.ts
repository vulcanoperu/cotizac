import { CircleCheck, CircleDashed, CircleX, Clock3, FileCheck2, Send } from 'lucide-react'
import type { QuotationStatus } from '@/types/domain'

/** Los estados se comunican con icono + texto + color (nunca solo color). */
export const STATUS_META: Record<QuotationStatus, { label: string; className: string; Icon: typeof Send }> = {
  draft: { label: 'Borrador', className: 'bg-surface-2 text-ink-2 ring-line-strong', Icon: CircleDashed },
  issued: { label: 'Emitida', className: 'bg-primary-soft text-primary-ink ring-primary/25', Icon: FileCheck2 },
  sent: { label: 'Enviada', className: 'bg-info-soft text-info-ink ring-info/25', Icon: Send },
  accepted: { label: 'Aceptada', className: 'bg-success-soft text-success-ink ring-success/25', Icon: CircleCheck },
  rejected: { label: 'Rechazada', className: 'bg-danger-soft text-danger-ink ring-danger/25', Icon: CircleX },
  expired: { label: 'Vencida', className: 'bg-warning-soft text-warning-ink ring-warning/30', Icon: Clock3 },
}
