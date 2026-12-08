import { AnimatePresence, m } from 'motion/react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { stepVariants } from '@/components/motion/tokens'
import { Button } from '@/components/ui/Button'
import { ProgressSteps } from '@/components/ui/ProgressSteps'

export interface FormStep {
  /** Nombre corto en el indicador de progreso */
  label: string
  /** Pregunta o título del paso */
  title: string
}

/**
 * Marco del asistente: progreso, título del paso y contenido con transición.
 * El título recibe el foco al cambiar de paso (los lectores de pantalla lo anuncian).
 */
export function FormStepsFrame({ steps, step, dir, onBack, children }: { steps: FormStep[]; step: number; dir: number; onBack: (i: number) => void; children: ReactNode }) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    titleRef.current?.focus()
  }, [step])

  return (
    <>
      <div className="mb-6">
        <ProgressSteps steps={steps.map((s) => s.label)} current={step} onStepClick={onBack} />
      </div>
      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <m.div key={step} custom={dir} variants={stepVariants} initial="enter" animate="center" exit="exit" className="flex flex-col gap-6">
          <h2 ref={titleRef} tabIndex={-1} className="text-[1.5rem] leading-tight font-extrabold tracking-tight text-ink outline-none sm:text-[1.75rem]">
            {steps[step]!.title}
          </h2>
          {children}
        </m.div>
      </AnimatePresence>
    </>
  )
}

/** Botones del pie: Atrás / Cancelar a la izquierda; Continuar o Guardar a la derecha. */
export function FormStepsNav({
  step,
  isLast,
  onBack,
  onCancel,
  submitLabel,
  submitIcon,
  loading,
}: {
  step: number
  isLast: boolean
  onBack: () => void
  onCancel: () => void
  submitLabel: string
  submitIcon: ReactNode
  loading: boolean
}) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:justify-between">
      {step > 0 ? (
        <Button variant="ghost" onClick={onBack} icon={<ArrowLeft className="size-5" aria-hidden="true" />}>
          Atrás
        </Button>
      ) : (
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      )}
      {/* Un solo botón de envío: en los pasos intermedios "Continuar" avanza (también con Enter). */}
      <Button type="submit" loading={loading} icon={isLast ? submitIcon : undefined} iconRight={isLast ? undefined : <ArrowRight className="size-5" aria-hidden="true" />} className="sm:min-w-52">
        {isLast ? submitLabel : 'Continuar'}
      </Button>
    </div>
  )
}
