import type { DocumentModel } from '@/features/quotations/documentModel'
import { formatMoney } from '@/lib/currency/format'
import { formatDateLong } from '@/lib/dates'
import { toWhatsAppNumber } from '@/lib/validation/peru'

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export function shareMessage(model: DocumentModel): string {
  return [
    `Hola${model.client.contactName ? ` ${model.client.contactName}` : ''}, le saluda ${model.issuer.tradeName}.`,
    `Le comparto la cotización ${model.number ?? ''} por ${formatMoney(model.total, model.currency)}, válida hasta el ${formatDateLong(model.validUntil)}.`,
    '¡Quedamos atentos a sus comentarios!',
  ].join('\n')
}

export function canShareFiles(): boolean {
  if (typeof navigator === 'undefined' || !navigator.canShare) return false
  try {
    const probe = new File([new Blob(['x'], { type: 'application/pdf' })], 'x.pdf', { type: 'application/pdf' })
    return navigator.canShare({ files: [probe] })
  } catch {
    return false
  }
}

export type ShareOutcome = 'shared' | 'cancelled' | 'fallback'

/**
 * Comparte el PDF real con Web Share API (móviles compatibles).
 * Si no hay soporte devuelve "fallback": la pantalla descargará el archivo y
 * abrirá WhatsApp con el mensaje, indicando que hay que adjuntarlo a mano.
 */
export async function sharePdf(blob: Blob, fileName: string, model: DocumentModel): Promise<ShareOutcome> {
  if (!canShareFiles()) return 'fallback'
  const file = new File([blob], fileName, { type: 'application/pdf' })
  try {
    await navigator.share({ files: [file], title: `Cotización ${model.number ?? ''}`, text: shareMessage(model) })
    return 'shared'
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
    return 'fallback'
  }
}

export function whatsappUrl(model: DocumentModel): string {
  const phone = toWhatsAppNumber(model.client.phone)
  const text = encodeURIComponent(shareMessage(model))
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`
}
