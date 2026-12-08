import { z } from 'zod'
import { documentNumberError, type DocumentType } from '@/lib/validation/peru'
import { optionalEmail, optionalPhone } from '@/features/settings/schemas'

/** Documento que corresponde: una empresa siempre usa RUC; una persona, DNI o RUC. */
export function clientDocumentType(kind: 'person' | 'company', documentType: DocumentType): DocumentType {
  return kind === 'company' ? 'ruc' : documentType
}

/** Solo el nombre es obligatorio. Lo demás puede completarse después. */
export const clientSchema = z
  .object({
    kind: z.enum(['person', 'company']),
    /** DNI (exactamente 8 números) o RUC (exactamente 11). Solo se usa en el formulario. */
    documentType: z.enum(['dni', 'ruc']),
    name: z.string().trim().min(2, { error: 'Escribe el nombre del cliente.' }).max(120, { error: 'Usa como máximo 120 caracteres.' }),
    documentNumber: z.string().trim(),
    phone: optionalPhone,
    email: optionalEmail,
    address: z.string().trim().max(160),
    contactName: z.string().trim().max(80),
    notes: z.string().trim().max(500),
  })
  .superRefine((v, ctx) => {
    const message = documentNumberError(clientDocumentType(v.kind, v.documentType), v.documentNumber)
    if (message) ctx.addIssue({ code: 'custom', path: ['documentNumber'], message })
  })

export type ClientFormValues = z.infer<typeof clientSchema>

export const emptyClient: ClientFormValues = {
  kind: 'person',
  documentType: 'dni',
  name: '',
  documentNumber: '',
  phone: '',
  email: '',
  address: '',
  contactName: '',
  notes: '',
}
