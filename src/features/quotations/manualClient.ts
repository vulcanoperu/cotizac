import { z } from 'zod'
import { optionalEmail, optionalPhone } from '@/features/settings/schemas'
import { documentNumberError, documentTypeOf } from '@/lib/validation/peru'
import type { ManualClient, QuotationSnapshot } from '@/types/domain'

/** Cliente escrito a mano en una cotización en blanco: solo el nombre es obligatorio. */
const manualClientSchema = z.object({
  name: z.string().trim().min(2, { error: 'Escribe el nombre de tu cliente.' }).max(120, { error: 'Usa como máximo 120 caracteres.' }),
  documentNumber: z
    .string()
    .trim()
    .superRefine((v, ctx) => {
      if (!v || v.length === 8) return
      const message = v.length === 11 ? documentNumberError(documentTypeOf(v), v) : 'El DNI tiene 8 números y el RUC, 11.'
      if (message) ctx.addIssue({ code: 'custom', message })
    }),
  phone: optionalPhone,
  email: optionalEmail,
  address: z.string().trim().max(160, { error: 'Usa como máximo 160 caracteres.' }),
})

export const EMPTY_MANUAL_CLIENT: ManualClient = { name: '', documentNumber: '', phone: '', email: '', address: '' }

export type ManualClientErrors = Partial<Record<keyof ManualClient, string>>

export function manualClientErrors(c: ManualClient): ManualClientErrors {
  const r = manualClientSchema.safeParse(c)
  const errors: ManualClientErrors = {}
  for (const issue of r.error?.issues ?? []) errors[issue.path[0] as keyof ManualClient] ??= issue.message
  return errors
}

/** Igual que `private.clean_client_data`: con 11 números es un RUC (empresa). */
export function manualClientSnapshot(c: ManualClient): QuotationSnapshot['client'] {
  const t = (v: string) => v.trim()
  return { kind: t(c.documentNumber).length === 11 ? 'company' : 'person', name: t(c.name), documentNumber: t(c.documentNumber), phone: t(c.phone), email: t(c.email), address: t(c.address), contactName: '' }
}
