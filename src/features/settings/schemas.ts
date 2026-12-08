import { z } from 'zod'
import { DEFAULT_DOCUMENT_COLOR, DOCUMENT_COLORS } from '@/lib/documentColors'
import { documentNumberError, isValidPeruPhone } from '@/lib/validation/peru'

/** RUC opcional: vacío, o exactamente 11 números y válido para SUNAT. */
export const optionalRuc = z
  .string()
  .trim()
  .superRefine((v, ctx) => {
    const message = documentNumberError('ruc', v)
    if (message) ctx.addIssue({ code: 'custom', message })
  })

export const optionalPhone = z
  .string()
  .trim()
  .refine((v) => v === '' || isValidPeruPhone(v), { error: 'Revisa el teléfono: por ejemplo 987 654 321.' })

export const optionalEmail = z
  .string()
  .trim()
  .refine((v) => v === '' || z.email().safeParse(v).success, { error: 'Revisa el correo, por ejemplo: ventas@minegocio.pe' })

export const businessSchema = z.object({
  tradeName: z.string().trim().min(2, { error: 'Escribe el nombre de tu negocio.' }).max(80, { error: 'Usa como máximo 80 caracteres.' }),
  legalName: z.string().trim().max(120),
  ruc: optionalRuc,
  address: z.string().trim().max(160),
  phone: optionalPhone,
  email: optionalEmail,
  bankInfo: z.string().trim().max(400),
  logoDataUrl: z.string().nullable(),
  brandColor: z.enum(DOCUMENT_COLORS).catch(DEFAULT_DOCUMENT_COLOR),
})
export type BusinessValues = z.infer<typeof businessSchema>
