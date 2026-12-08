import { formatDateLong } from '@/lib/dates'
import { formatAmount, formatMoney, formatPrice, formatQuantity, CURRENCY_LABEL } from '@/lib/currency/format'
import { isZeroMoney } from '@/lib/currency/money'
import { formatPhone } from '@/lib/validation/peru'
import { documentPalette } from '@/lib/documentColors'
import { docLabel, type DocumentModel } from '../documentModel'

/**
 * Vista previa HTML del documento comercial. Sobria y profesional
 * (sin ilustraciones de la app). Refleja el mismo modelo que el PDF.
 */
export function QuotationDocument({ model }: { model: DocumentModel }) {
  const { issuer, client, currency } = model
  const color = documentPalette(issuer.brandColor)
  return (
    <article aria-label="Vista previa del documento" className="overflow-hidden rounded-[20px] border border-line bg-white text-[#202438] shadow-soft">
      <div className="h-2" style={{ backgroundColor: color.main }} aria-hidden="true" />
      <div className="p-5 sm:p-8">
        <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            {issuer.logoDataUrl ? (
              <img src={issuer.logoDataUrl} alt={`Logotipo de ${issuer.tradeName}`} className="size-16 rounded-xl object-contain" />
            ) : (
              <span className="flex size-16 shrink-0 items-center justify-center rounded-xl text-2xl font-extrabold"
                style={{ backgroundColor: color.soft, color: color.main }}
                aria-hidden="true">
                {issuer.tradeName.slice(0, 1)}
              </span>
            )}
            <div className="text-sm leading-relaxed text-[#50566E]">
              <p className="text-lg font-extrabold text-[#202438]">{issuer.tradeName}</p>
              {issuer.legalName && issuer.legalName !== issuer.tradeName && <p>{issuer.legalName}</p>}
              {issuer.ruc && <p>RUC {issuer.ruc}</p>}
              {issuer.address && <p>{issuer.address}</p>}
              <p>{[issuer.phone && formatPhone(issuer.phone), issuer.email].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          <div className="rounded-2xl p-4 sm:min-w-56 sm:text-right" style={{ backgroundColor: color.soft }}>
            <p className="text-xs font-bold tracking-[0.12em] uppercase" style={{ color: color.main }}>
              Cotización
            </p>
            <p className="text-xl font-extrabold">{model.number ?? 'Borrador'}</p>
            <p className="mt-1 text-sm text-[#50566E]">Emitida: {formatDateLong(model.issueDate)}</p>
            <p className="text-sm text-[#50566E]">Válida hasta: {formatDateLong(model.validUntil)}</p>
          </div>
        </header>

        <section className="mt-6 rounded-2xl border border-[#E3E5EF] p-4">
          <p className="text-xs font-bold tracking-[0.12em] text-[#6B7189] uppercase">Cliente</p>
          <p className="mt-1 font-bold">{client.name}</p>
          <p className="text-sm text-[#50566E]">
            {[docLabel(client.kind, client.documentNumber), client.contactName && `Atención: ${client.contactName}`, client.phone && formatPhone(client.phone), client.email]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {client.address && <p className="text-sm text-[#50566E]">{client.address}</p>}
        </section>

        {/* En pantallas angostas la tabla se desliza de lado: también con el teclado. */}
        <div className="mt-6 overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" tabIndex={0} role="region" aria-label="Ítems de la cotización">
          <table className="w-full min-w-[34rem] border-collapse text-sm">
            <caption className="sr-only">Detalle de productos y servicios</caption>
            <thead>
              <tr className="bg-[#F1F2F8] text-left text-[#50566E]">
                <th scope="col" className="rounded-l-xl px-3 py-2.5 font-semibold">#</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Descripción</th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">Cant.</th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">P. unit.</th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">Dscto.</th>
                <th scope="col" className="rounded-r-xl px-3 py-2.5 text-right font-semibold">Importe</th>
              </tr>
            </thead>
            <tbody>
              {model.items.map((it, i) => (
                <tr key={i} className="border-b border-[#E3E5EF] align-top last:border-0">
                  <td className="px-3 py-3 text-[#6B7189]">{i + 1}</td>
                  <td className="px-3 py-3">
                    <p className="font-semibold">{it.name}</p>
                    {it.description && <p className="text-[#6B7189]">{it.description}</p>}
                  </td>
                  <td className="tabular px-3 py-3 text-right whitespace-nowrap">
                    {formatQuantity(it.quantity)} <span className="text-[#6B7189]">{it.unit.toLowerCase()}</span>
                  </td>
                  <td className="tabular px-3 py-3 text-right whitespace-nowrap">{formatPrice(it.unitPrice)}</td>
                  <td className="tabular px-3 py-3 text-right whitespace-nowrap text-[#6B7189]">{isZeroMoney(it.discount) ? '—' : `− ${formatAmount(it.discount)}`}</td>
                  <td className="tabular px-3 py-3 text-right font-semibold whitespace-nowrap">{formatAmount(it.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex justify-end">
          <div className="w-full max-w-xs text-sm">
            <dl>
              {!isZeroMoney(model.globalDiscount) && (
                <>
                  <div className="flex justify-between py-1">
                    <dt className="text-[#50566E]">Suma de ítems</dt>
                    <dd className="tabular font-semibold">{formatMoney(model.itemsTotal, currency)}</dd>
                  </div>
                  <div className="flex justify-between py-1">
                    <dt className="text-[#50566E]">Descuento general</dt>
                    <dd className="tabular font-semibold">− {formatMoney(model.globalDiscount, currency)}</dd>
                  </div>
                </>
              )}
              {model.taxMode !== 'none' && (
                <>
                  <div className="flex justify-between py-1">
                    <dt className="text-[#50566E]">Subtotal</dt>
                    <dd className="tabular font-semibold">{formatMoney(model.subtotal, currency)}</dd>
                  </div>
                  <div className="flex justify-between py-1">
                    <dt className="text-[#50566E]">IGV ({model.taxRate}%)</dt>
                    <dd className="tabular font-semibold">{formatMoney(model.tax, currency)}</dd>
                  </div>
                </>
              )}
              <div className="mt-2 flex items-baseline justify-between rounded-xl px-4 py-3 text-white" style={{ backgroundColor: color.main }}>
                <dt className="font-bold">Total</dt>
                <dd className="tabular text-lg font-extrabold">{formatMoney(model.total, currency)}</dd>
              </div>
            </dl>
            <p className="mt-2 text-right text-xs text-[#6B7189]">
              Moneda: {CURRENCY_LABEL[currency]}
              {model.taxMode === 'none' ? ' · Importes sin IGV' : model.taxMode === 'included' ? ' · Precios con IGV incluido' : ''}
            </p>
          </div>
        </div>

        {(model.paymentMethod || model.terms || model.notes || issuer.bankInfo) && (
          <div className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
            {model.paymentMethod && <DocBlock title="Forma de pago" text={model.paymentMethod} />}
            {model.terms && <DocBlock title="Condiciones" text={model.terms} />}
            {model.notes && <DocBlock title="Observaciones" text={model.notes} />}
            {issuer.bankInfo && <DocBlock title="Datos de pago" text={issuer.bankInfo} />}
          </div>
        )}
        <p className="mt-6 border-t border-[#E3E5EF] pt-3 text-center text-xs text-[#6B7189]">
          Documento comercial sin valor tributario. No es una factura ni un comprobante electrónico.
        </p>
      </div>
    </article>
  )
}

function DocBlock({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <p className="text-xs font-bold tracking-[0.12em] text-[#6B7189] uppercase">{title}</p>
      <p className="mt-1 whitespace-pre-line text-[#50566E]">{text}</p>
    </div>
  )
}
