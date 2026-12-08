import { Store } from 'lucide-react'
import { documentPalette } from '@/lib/documentColors'
import type { DocumentColor } from '@/types/domain'

interface Props {
  tradeName: string
  logoDataUrl: string | null
  color: DocumentColor
}

/**
 * Miniatura de ejemplo del encabezado de una cotización con el color elegido.
 * Usa los colores del documento (no tokens): el documento siempre es blanco.
 */
export function QuotePreviewMini({ tradeName, logoDataUrl, color }: Props) {
  const p = documentPalette(color)
  return (
    <figure>
      <div
        role="img"
        aria-label={`Ejemplo de tu cotización en color ${p.label.toLowerCase()}`}
        className="overflow-hidden rounded-[20px] border border-line bg-white text-[#202438] shadow-soft"
      >
        <div className="flex items-center gap-3 px-4 py-3 text-white transition-colors duration-200" style={{ backgroundColor: p.main }}>
          {logoDataUrl ? (
            <img src={logoDataUrl} alt="" className="size-9 shrink-0 rounded-lg bg-white object-contain p-0.5" />
          ) : (
            <Store className="size-7 shrink-0" aria-hidden="true" />
          )}
          <span className="min-w-0 flex-1 truncate font-bold">{tradeName.trim() || 'Mi negocio'}</span>
          <span className="h-6 w-px bg-white/50" />
          <span className="text-sm font-extrabold tracking-wide">COTIZACIÓN</span>
        </div>
        <div className="flex items-end justify-between gap-4 px-4 py-4">
          <div className="flex flex-1 flex-col gap-2.5">
            <span className="h-2.5 w-4/5 rounded-full bg-[#E6E3F3]" />
            <span className="h-2.5 w-3/5 rounded-full bg-[#E6E3F3]" />
            <span className="h-2.5 w-2/5 rounded-full bg-[#E6E3F3]" />
          </div>
          <span className="tabular shrink-0 rounded-xl px-3 py-2 font-extrabold whitespace-nowrap transition-colors duration-200" style={{ backgroundColor: p.soft, color: p.main }}>
            Total S/ 150.00
          </span>
        </div>
      </div>
      <figcaption className="mt-2 text-center text-sm text-ink-2">Vista de ejemplo</figcaption>
    </figure>
  )
}
