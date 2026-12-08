import { useId } from 'react'

export type ClayIds = Record<'paper' | 'fold' | 'badge' | 'lilac' | 'soft' | 'shadow' | 'blur' | 'gold' | 'green' | 'skin' | 'hair' | 'leaf', string>

/** Ids únicos para los degradados/filtros de cada ilustración. */
export function useClayIds(): ClayIds {
  const id = useId().replace(/:/g, '')
  const keys = ['paper', 'fold', 'badge', 'lilac', 'soft', 'shadow', 'blur', 'gold', 'green', 'skin', 'hair', 'leaf'] as const
  return Object.fromEntries(keys.map((k) => [k, `${id}${k}`])) as ClayIds
}
