import { useState } from 'react'

/**
 * Estado de un asistente paso a paso dentro de un formulario (crear cliente o
 * producto). Recuerda la dirección del último cambio para animar la transición.
 */
export function useFormSteps(count: number) {
  const [state, setState] = useState({ step: 0, dir: 1 })
  const goTo = (i: number) => setState((s) => ({ step: Math.max(0, Math.min(count - 1, i)), dir: i >= s.step ? 1 : -1 }))
  return { step: state.step, dir: state.dir, goTo, isLast: state.step === count - 1 }
}
