import { z } from 'zod'
import { DEFAULT_DOCUMENT_COLOR, DOCUMENT_COLORS } from '@/lib/documentColors'
import { optionalEmail, optionalPhone, optionalRuc } from '@/features/settings/schemas'

export const nameSchema = z.object({
  name: z.string().trim().min(2, { error: 'Escribe cómo quieres que te llamemos.' }).max(60, { error: 'Usa como máximo 60 caracteres.' }),
})
export type NameValues = z.infer<typeof nameSchema>

export const businessStepSchema = z.object({
  tradeName: z.string().trim().min(2, { error: 'Escribe el nombre de tu negocio.' }).max(80, { error: 'Usa como máximo 80 caracteres.' }),
  ruc: optionalRuc,
  phone: optionalPhone,
  email: optionalEmail,
})
export type BusinessStepValues = z.infer<typeof businessStepSchema>

export const personalizeSchema = z.object({
  logoDataUrl: z.string().nullable(),
  brandColor: z.enum(DOCUMENT_COLORS).catch(DEFAULT_DOCUMENT_COLOR),
})
export type PersonalizeValues = z.infer<typeof personalizeSchema>
