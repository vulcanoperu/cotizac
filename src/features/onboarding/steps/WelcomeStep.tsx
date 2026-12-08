import { ArrowRight, Layers, Sparkles, Zap } from 'lucide-react'
import { WelcomeArt } from '@/components/illustrations/OnboardingIllustrations'
import { BrandMark } from '@/components/navigation/BrandMark'
import { Button } from '@/components/ui/Button'
import { OnboardingCard, StepTitle } from '../OnboardingShell'

const FEATURES = [
  { Icon: Zap, label: 'Rápido' },
  { Icon: Sparkles, label: 'Sencillo' },
  { Icon: Layers, label: 'Profesional' },
]

export function WelcomeStep({ onStart }: { onStart: () => void }) {
  return (
    <OnboardingCard wide>
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[1fr_1.15fr] lg:gap-10">
        <div className="mx-auto w-full max-w-64 sm:max-w-sm lg:order-last lg:max-w-none">
          <WelcomeArt />
        </div>
        <div>
          <BrandMark size="lg" />
          <StepTitle focusOnMount={false} className="mt-6 text-[2.25rem] sm:text-[3.25rem]">
            ¡Bienvenido <br className="hidden sm:inline" />a <span className="text-primary">Cotiza</span>!
          </StepTitle>
          <p className="mt-4 max-w-md text-lg text-ink-2">Tu asistente para crear cotizaciones profesionales de forma rápida, sencilla y con la imagen de tu negocio.</p>
          <ul className="mt-7 flex max-w-md divide-x divide-line">
            {FEATURES.map(({ Icon, label }) => (
              <li key={label} className="flex flex-1 flex-col items-center gap-2 px-2 text-center">
                <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary shadow-clay">
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <span className="font-semibold text-ink">{label}</span>
              </li>
            ))}
          </ul>
          <Button className="mt-8 w-full sm:w-auto sm:min-w-72" onClick={onStart} iconRight={<ArrowRight className="size-5" aria-hidden="true" />}>
            Comenzar
          </Button>
        </div>
      </div>
    </OnboardingCard>
  )
}
