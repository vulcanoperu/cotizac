import type { HistoryEvent, Quotation } from '@/types/domain'

const SHARED: HistoryEvent[] = ['sent', 'accepted', 'rejected', 'expired']

/** ¿El cliente ya la recibió? (alguna vez pasó por Enviada, Aceptada, Rechazada o Vencida) */
export const wasShared = (q: Pick<Quotation, 'statusHistory'>) => q.statusHistory.some((h) => SHARED.includes(h.status))

/**
 * Mismas reglas que la base de datos (`private.quotation_is_deletable`):
 * se elimina un borrador o una emitida que nunca se envió; las demás se archivan.
 */
export const canDelete = (q: Pick<Quotation, 'status' | 'statusHistory'>) => q.status === 'draft' || (q.status === 'issued' && !wasShared(q))
export const canArchive = (q: Pick<Quotation, 'status' | 'statusHistory'>) => q.status !== 'draft' && !canDelete(q)

/** Igual que `private.format_quotation_number`: prefijo + al menos 4 dígitos. */
export const formatQuotationNumber = (prefix: string, n: number) => `${prefix}${String(n).padStart(4, '0')}`
