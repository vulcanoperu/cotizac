import { ArrowRight, Check, Palette, Store, User } from 'lucide-react'
import { useEffect } from 'react'
import { AllSetArt } from '@/components/illustrations/OnboardingIllustrations'
import { BrandMark } from '@/components/navigation/BrandMark'
import { Button } from '@/components/ui/Button'
import { celebrateMilestone } from '@/lib/celebrate'
import { OnboardingCard, StepTitle } from '../OnboardingShell'

export interface SetupSummary {
  name: string
  tradeName: string
  /** Logotipo y color elegidos (siempre hay un color: el morado viene por defecto). */
  personalization: string
}

export function DoneStep({ summary, onFinish }: { summary: SetupSummary; onFinish: () => void }) {
  useEffect(() => {
    void celebrateMilestone()
  }, [])

  const rows = [
    { Icon: User, title: 'Usuario', value: summary.name },
    { Icon: Store, title: 'Negocio', value: summary.tradeName },
    { Icon: Palette, title: 'Personalización', value: summary.personalization },
  ]

  return (
    <OnboardingCard wide>
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[1fr_1.1fr] lg:gap-12">
        <div className="mx-auto w-56 sm:w-72 lg:w-full">
          <AllSetArt />
        </div>
        <div className="min-w-0">
          <BrandMark size="lg" />
          <StepTitle className="mt-5 text-[2.25rem] sm:text-[3rem]">¡Todo está listo!</StepTitle>
          <p className="mt-2 text-lg text-ink-2">Tu cuenta está preparada para crear cotizaciones.</p>
          <h2 className="mt-6 text-lg font-bold text-ink">Tu configuración</h2>
          <ul className="mt-3 divide-y divide-line rounded-[24px] border border-line bg-surface px-4">
            {rows.map(({ Icon, title, value }) => (
              <li key={title} className="flex items-center gap-4 py-3.5">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-ink">{title}</span>
                  <span className="block break-words text-ink-2">{value}</span>
                </span>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-success-soft text-success-ink">
                  <Check className="size-5" strokeWidth={3} aria-hidden="true" />
                  <span className="sr-only">Listo</span>
                </span>
              </li>
            ))}
          </ul>
          <Button block className="mt-7" onClick={onFinish} iconRight={<ArrowRight className="size-5" aria-hidden="true" />}>
            Ir al inicio
          </Button>
        </div>
      </div>
    </OnboardingCard>
  )
}
