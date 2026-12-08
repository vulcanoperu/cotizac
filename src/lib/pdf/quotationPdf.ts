import type { DocumentModel } from '@/features/quotations/documentModel'
import { docLabel } from '@/features/quotations/documentModel'
import { CURRENCY_LABEL, formatAmount, formatMoney, formatPrice, formatQuantity } from '@/lib/currency/format'
import { isZeroMoney } from '@/lib/currency/money'
import { formatDateLong } from '@/lib/dates'
import { documentPalette, hexToRgb } from '@/lib/documentColors'
import { formatPhone } from '@/lib/validation/peru'

/**
 * Generación del PDF en el navegador. jsPDF y AutoTable se importan
 * dinámicamente (no forman parte del bundle inicial).
 * Plantilla versión 1 — documento comercial, NO comprobante SUNAT.
 */
export const PDF_TEMPLATE_VERSION = 1

const INK: [number, number, number] = [32, 36, 56]
const INK2: [number, number, number] = [80, 86, 110]
const INK3: [number, number, number] = [107, 113, 137]
const LINE: [number, number, number] = [227, 229, 239]

/** Fuentes estándar de PDF (WinAnsi): normalizamos caracteres fuera de Latin-1. */
export function pdfText(s: string): string {
  return s
    .replace(/[−–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/[^\n -ÿ]/g, '?')
}

export function quotationFileName(model: DocumentModel): string {
  const slug = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40)
  return `Cotizacion-${slug(model.number ?? 'borrador')}-${slug(model.client.name)}.pdf`
}

function imageFormat(dataUrl: string): 'PNG' | 'JPEG' {
  return dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG'
}

export async function generateQuotationPdf(model: DocumentModel): Promise<{ blob: Blob; fileName: string }> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 16
  const t = (s: string) => pdfText(s)
  const { issuer, client, currency } = model
  // Color del negocio guardado en la copia histórica (o el actual en borradores)
  const palette = documentPalette(issuer.brandColor)
  const PRIMARY = hexToRgb(palette.main)
  const SOFT = hexToRgb(palette.soft)

  doc.setProperties({ title: t(`Cotización ${model.number ?? 'borrador'} - ${issuer.tradeName}`), creator: 'Cotiza', subject: 'Cotización comercial' })

  // Barra superior
  doc.setFillColor(...PRIMARY)
  doc.rect(0, 0, W, 3.5, 'F')

  // Emisor
  let x = M
  const top = 14
  if (issuer.logoDataUrl) {
    try {
      doc.addImage(issuer.logoDataUrl, imageFormat(issuer.logoDataUrl), M, top, 22, 22, undefined, 'FAST')
      x = M + 27
    } catch {
      x = M
    }
  }
  doc.setTextColor(...INK)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text(t(issuer.tradeName), x, top + 5)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...INK2)
  const issuerLines = [
    issuer.legalName && issuer.legalName !== issuer.tradeName ? issuer.legalName : '',
    issuer.ruc ? `RUC ${issuer.ruc}` : '',
    issuer.address,
    [issuer.phone && formatPhone(issuer.phone), issuer.email].filter(Boolean).join('  ·  '),
  ].filter(Boolean)
  issuerLines.forEach((line, i) => doc.text(t(line), x, top + 11 + i * 4.4, { maxWidth: 100 }))

  // Recuadro del número
  const boxW = 62
  const boxX = W - M - boxW
  doc.setFillColor(...SOFT)
  doc.roundedRect(boxX, top - 2, boxW, 30, 3, 3, 'F')
  doc.setTextColor(...PRIMARY)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text('COTIZACIÓN', boxX + boxW - 5, top + 4, { align: 'right' })
  doc.setTextColor(...INK)
  doc.setFontSize(15)
  doc.text(t(model.number ?? 'Borrador'), boxX + boxW - 5, top + 11, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...INK2)
  doc.text(t(`Emitida: ${formatDateLong(model.issueDate)}`), boxX + boxW - 5, top + 18, { align: 'right' })
  doc.text(t(`Válida hasta: ${formatDateLong(model.validUntil)}`), boxX + boxW - 5, top + 23, { align: 'right' })

  // Cliente
  let y = Math.max(top + 13 + issuerLines.length * 4.4, top + 32) + 4
  const clientDetail = [docLabel(client.kind, client.documentNumber), client.contactName && `Atención: ${client.contactName}`, client.phone && formatPhone(client.phone), client.email]
    .filter(Boolean)
    .join('  ·  ')
  const clientH = 13 + (clientDetail ? 4.5 : 0) + (client.address ? 4.5 : 0)
  doc.setDrawColor(...LINE)
  doc.setLineWidth(0.3)
  doc.roundedRect(M, y, W - 2 * M, clientH, 3, 3, 'S')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(...INK3)
  doc.text('CLIENTE', M + 5, y + 5.5)
  doc.setFontSize(11)
  doc.setTextColor(...INK)
  doc.text(t(client.name), M + 5, y + 10.5)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...INK2)
  let cy = y + 15
  if (clientDetail) {
    doc.text(t(clientDetail), M + 5, cy)
    cy += 4.5
  }
  if (client.address) doc.text(t(client.address), M + 5, cy)
  y += clientH + 6

  // Tabla de ítems (encabezado repetido en cada página)
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M, top: 22, bottom: 20 },
    showHead: 'everyPage',
    head: [['#', 'Descripción', 'Cant.', 'P. unit.', 'Dscto.', 'Importe']],
    body: model.items.map((it, i) => [
      String(i + 1),
      t(it.description ? `${it.name}\n${it.description}` : it.name),
      t(`${formatQuantity(it.quantity)} ${it.unit.toLowerCase()}`),
      formatPrice(it.unitPrice),
      isZeroMoney(it.discount) ? '-' : `-${formatAmount(it.discount)}`,
      formatAmount(it.total),
    ]),
    styles: { font: 'helvetica', fontSize: 9, textColor: INK, cellPadding: { top: 2.6, bottom: 2.6, left: 2.5, right: 2.5 }, lineColor: LINE, lineWidth: 0, overflow: 'linebreak', valign: 'top' },
    headStyles: { fillColor: [241, 242, 248], textColor: INK2, fontStyle: 'bold', fontSize: 8.5 },
    bodyStyles: { lineWidth: { bottom: 0.25 } },
    columnStyles: {
      0: { cellWidth: 8, textColor: INK3 },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 24, halign: 'right' },
      3: { cellWidth: 24, halign: 'right' },
      4: { cellWidth: 20, halign: 'right', textColor: INK3 },
      5: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
    },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        doc.setFillColor(...PRIMARY)
        doc.rect(0, 0, W, 2, 'F')
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(9)
        doc.setTextColor(...INK2)
        doc.text(t(`${issuer.tradeName}  ·  Cotización ${model.number ?? 'borrador'}`), M, 13)
      }
    },
  } as Parameters<typeof autoTable>[1])

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = ((doc as any).lastAutoTable?.finalY ?? y) + 6
  const ensure = (needed: number) => {
    if (y + needed > H - 22) {
      doc.addPage()
      y = 22
    }
  }

  // Totales
  const totalsRows: Array<[string, string]> = []
  if (!isZeroMoney(model.globalDiscount)) {
    totalsRows.push(['Suma de ítems', formatMoney(model.itemsTotal, currency)])
    totalsRows.push(['Descuento general', `- ${formatMoney(model.globalDiscount, currency)}`])
  }
  if (model.taxMode !== 'none') {
    totalsRows.push(['Subtotal', formatMoney(model.subtotal, currency)])
    totalsRows.push([`IGV (${model.taxRate}%)`, formatMoney(model.tax, currency)])
  }
  ensure(totalsRows.length * 6 + 22)
  const tw = 80
  const tx = W - M - tw
  doc.setFontSize(9.5)
  for (const [label, value] of totalsRows) {
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...INK2)
    doc.text(t(label), tx + 2, y + 4)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...INK)
    doc.text(t(value), W - M - 2, y + 4, { align: 'right' })
    y += 6
  }
  doc.setFillColor(...PRIMARY)
  doc.roundedRect(tx, y + 1, tw, 11, 2.5, 2.5, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('Total', tx + 4, y + 8.2)
  doc.setFontSize(12.5)
  doc.text(t(formatMoney(model.total, currency)), W - M - 4, y + 8.3, { align: 'right' })
  y += 16
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...INK3)
  const taxNote = model.taxMode === 'none' ? ' · Importes sin IGV' : model.taxMode === 'included' ? ' · Precios con IGV incluido' : ''
  doc.text(t(`Moneda: ${CURRENCY_LABEL[currency]}${taxNote}`), W - M, y, { align: 'right' })
  y += 8

  // Bloques de texto
  const allBlocks: Array<[string, string]> = [
    ['FORMA DE PAGO', model.paymentMethod],
    ['CONDICIONES', model.terms],
    ['OBSERVACIONES', model.notes],
    ['DATOS DE PAGO', issuer.bankInfo],
  ]
  const blocks = allBlocks.filter(([, v]) => v.trim() !== '')
  for (const [title, text] of blocks) {
    const lines = doc.splitTextToSize(t(text), W - 2 * M) as string[]
    ensure(8 + lines.length * 4.4)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.setTextColor(...INK3)
    doc.text(title, M, y)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...INK2)
    doc.text(lines, M, y + 5)
    y += 8 + lines.length * 4.4
  }

  // Pie en todas las páginas
  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    doc.setDrawColor(...LINE)
    doc.line(M, H - 14, W - M, H - 14)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...INK3)
    doc.text(t('Documento comercial sin valor tributario. No es una factura ni un comprobante electrónico.'), M, H - 9)
    doc.text(`Página ${p} de ${pages}`, W - M, H - 9, { align: 'right' })
  }

  return { blob: doc.output('blob'), fileName: quotationFileName(model) }
}
