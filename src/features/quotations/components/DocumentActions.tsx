import { AnimatePresence, m } from 'motion/react'
import { Download, ExternalLink, MessageCircle, Paperclip } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { SPRING } from '@/components/motion/tokens'
import { downloadBlob, sharePdf, whatsappUrl } from '@/lib/pdf/share'
import { toast } from '@/stores/toasts'
import { cn } from '@/utils/cn'
import type { DocumentModel } from '../documentModel'

async function buildPdf(model: DocumentModel) {
  const { generateQuotationPdf } = await import('@/lib/pdf/quotationPdf')
  return generateQuotationPdf(model)
}

/**
 * Descargar PDF y compartir por WhatsApp. Nunca se marca la cotización como
 * “enviada” automáticamente: eso lo decide el usuario cambiando el estado.
 */
export function DocumentActions({ model, layout = 'row' }: { model: DocumentModel; layout?: 'row' | 'stack' }) {
  const [busy, setBusy] = useState<'download' | 'share' | null>(null)
  const [manualAttach, setManualAttach] = useState(false)

  const download = async () => {
    setBusy('download')
    try {
      const { blob, fileName } = await buildPdf(model)
      downloadBlob(blob, fileName)
      toast.success('PDF descargado', fileName)
    } catch {
      toast.error('No pudimos crear el PDF', 'Vuelve a intentarlo en unos segundos.')
    } finally {
      setBusy(null)
    }
  }

  const share = async () => {
    setBusy('share')
    try {
      const { blob, fileName } = await buildPdf(model)
      const outcome = await sharePdf(blob, fileName, model)
      if (outcome === 'fallback') {
        downloadBlob(blob, fileName)
        setManualAttach(true)
      }
    } catch {
      toast.error('No pudimos preparar el archivo', 'Vuelve a intentarlo en unos segundos.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className={cn('flex gap-3', layout === 'stack' ? 'flex-col' : 'flex-col sm:flex-row')}>
        <Button variant="secondary" block={layout === 'stack'} loading={busy === 'download'} disabled={busy !== null} onClick={() => void download()} icon={<Download className="size-5 text-primary" aria-hidden="true" />}>
          Descargar PDF
        </Button>
        <Button variant="success" block={layout === 'stack'} loading={busy === 'share'} disabled={busy !== null} onClick={() => void share()} icon={<MessageCircle className="size-5" aria-hidden="true" />}>
          Compartir por WhatsApp
        </Button>
      </div>
      <AnimatePresence>
        {manualAttach && (
          <m.div
            role="status"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0, transition: SPRING.soft }}
            exit={{ opacity: 0 }}
            className="rounded-[20px] border border-success/30 bg-success-soft p-4"
          >
            <p className="flex items-center gap-2 font-bold text-ink">
              <Paperclip className="size-5 text-success" aria-hidden="true" />
              Ya descargamos tu PDF
            </p>
            <p className="mt-1 text-ink-2">
              Este dispositivo no permite adjuntar archivos automáticamente. Abre WhatsApp con el mensaje listo y <strong className="text-ink">adjunta el PDF con el clip</strong>.
            </p>
            <a
              href={whatsappUrl(model)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex h-12 items-center gap-2 rounded-control bg-success px-5 font-semibold text-white hover:brightness-110"
            >
              Abrir WhatsApp
              <ExternalLink className="size-4" aria-hidden="true" />
              <span className="sr-only">(se abre en una pestaña nueva)</span>
            </a>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}
