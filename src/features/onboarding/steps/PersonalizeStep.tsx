import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, Rocket } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { ColorSwatches } from '@/components/forms/ColorSwatches'
import { LogoPicker } from '@/components/forms/LogoPicker'
import { PersonalizeArt } from '@/components/illustrations/OnboardingIllustrations'
import { Button } from '@/components/ui/Button'
import { OnboardingCard, StepProgress, StepTitle } from '../OnboardingShell'
import { QuotePreviewMini } from '../QuotePreviewMini'
import { personalizeSchema, type PersonalizeValues } from '../schemas'

interface Props {
  tradeName: string
  defaults: PersonalizeValues
  saving: boolean
  onBack: () => void
  onSubmit: (v: PersonalizeValues) => void
}

export function PersonalizeStep({ tradeName, defaults, saving, onBack, onSubmit }: Props) {
  const { control, handleSubmit } = useForm<PersonalizeValues>({
    resolver: zodResolver(personalizeSchema),
    values: defaults,
    resetOptions: { keepDirtyValues: true },
  })
  const [logo, color] = useWatch({ control, name: ['logoDataUrl', 'brandColor'] })

  return (
    <OnboardingCard wide>
      <StepProgress step={3} />
      <div className="mt-5 text-center">
        <StepTitle>Dale tu toque personal</StepTitle>
        <p className="mt-2 text-lg text-ink-2">Así se verán tus cotizaciones.</p>
      </div>
      <form className="mt-6 grid grid-cols-1 items-center gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-12" noValidate onSubmit={handleSubmit(onSubmit)}>
        <div className="mx-auto hidden w-full max-w-sm lg:block">
          <PersonalizeArt />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Controller
            control={control}
            name="logoDataUrl"
            render={({ field }) => <LogoPicker variant="compact" value={field.value} onChange={field.onChange} />}
          />
          <Controller control={control} name="brandColor" render={({ field }) => <ColorSwatches value={field.value} onChange={field.onChange} />} />
          <QuotePreviewMini tradeName={tradeName} logoDataUrl={logo} color={color} />

          <p className="text-center text-[0.9375rem] text-ink-2">
            Ambos son opcionales. Puedes cambiarlos cuando quieras en Configuración › Mi negocio.
          </p>

          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <Button variant="secondary" className="sm:flex-1" onClick={onBack} icon={<ArrowLeft className="size-5" aria-hidden="true" />}>
              Atrás
            </Button>
            <Button type="submit" className="sm:flex-[1.6]" loading={saving} iconRight={<Rocket className="size-5" aria-hidden="true" />}>
              ¡Empecemos!
            </Button>
          </div>
        </div>
      </form>
    </OnboardingCard>
  )
}
