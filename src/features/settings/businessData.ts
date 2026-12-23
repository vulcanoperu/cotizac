import { businessReviewed } from '@/services/api'
import type { Company } from '@/types/domain'

/** Datos de la cabecera de las cotizaciones que el negocio aún no llenó, en palabras para mostrar. */
export function missingBusinessData(c: Company): string[] {
  return [
    !c.tradeName && 'nombre comercial',
    !c.legalName && 'razón social',
    !c.ruc && 'RUC',
    !c.address && 'dirección',
    !c.phone && !c.email && 'teléfono o correo',
  ].filter((x): x is string => Boolean(x))
}

/** Listo si está completo, o si la persona ya lo revisó y guardó (hay negocios sin RUC ni razón social). */
export function isBusinessReady(c: Company): boolean {
  return missingBusinessData(c).length === 0 || (Boolean(c.tradeName) && businessReviewed())
}
