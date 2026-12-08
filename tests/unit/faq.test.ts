import { describe, expect, it } from 'vitest'
import { FAQ, searchFaq } from '@/features/help/faq'

describe('ayuda: buscar preguntas frecuentes', () => {
  it('sin texto muestra todo', () => {
    expect(searchFaq('   ')).toEqual(FAQ)
  })

  it('no distingue tildes ni mayúsculas y exige todas las palabras', () => {
    const r = searchFaq('NUMERACION inicial')
    expect(r.flatMap((g) => g.items.map((f) => f.q))).toContain('¿Puedo empezar la numeración en otro número?')
    expect(r.every((g) => g.items.length > 0)).toBe(true)
  })

  it('busca también en las respuestas y deja fuera los temas sin resultados', () => {
    const r = searchFaq('yape')
    expect(r.map((g) => g.id)).toEqual(['plan'])
  })

  it('sin coincidencias devuelve una lista vacía', () => {
    expect(searchFaq('xyzzy')).toEqual([])
  })
})
