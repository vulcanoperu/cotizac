import { z } from 'zod'
import { toDecimal } from '@/lib/currency/money'

export const BASE_UNITS = ['Unidad', 'Par', 'Docena', 'Caja', 'Metro', 'Kilogramo', 'Hora', 'Servicio'] as const

export const productSchema = z.object({
  kind: z.enum(['product', 'service']),
  name: z.string().trim().min(2, { error: 'Escribe el nombre del producto o servicio.' }).max(120, { error: 'Usa como máximo 120 caracteres.' }),
  code: z.string().trim().max(30),
  description: z.string().trim().max(300),
  unit: z.string().trim().min(1, { error: 'Elige o escribe una unidad.' }).max(20, { error: 'Usa como máximo 20 caracteres.' }),
  unitPrice: z
    .string()
    .trim()
    .refine((v) => v !== '' && /^\d+(\.\d{1,4})?$/.test(v), { error: 'Escribe el precio, por ejemplo 25.50' })
    .refine((v) => toDecimal(v).lessThan(10_000_000), { error: 'El precio es demasiado alto.' }),
  currency: z.enum(['PEN', 'USD']),
  /** '' = sin categoría */
  categoryId: z.string(),
})

/** Nombre de una categoría o subcategoría. */
export const categoryNameSchema = z
  .string()
  .trim()
  .min(1, { error: 'Escribe un nombre.' })
  .max(60, { error: 'Usa como máximo 60 caracteres.' })

export type ProductFormValues = z.infer<typeof productSchema>

export const emptyProduct: ProductFormValues = {
  kind: 'product',
  name: '',
  code: '',
  description: '',
  unit: 'Unidad',
  unitPrice: '',
  currency: 'PEN',
  categoryId: '',
}
