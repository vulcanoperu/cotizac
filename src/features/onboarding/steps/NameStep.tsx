import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, User } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { TextField } from '@/components/forms/Field'
import { ProfileArt } from '@/components/illustrations/OnboardingIllustrations'
import { Button } from '@/components/ui/Button'
import { OnboardingCard, StepProgress, StepTitle } from '../OnboardingShell'
import { nameSchema, type NameValues } from '../schemas'

export function NameStep({ defaultName, saving, onSubmit }: { defaultName: string; saving: boolean; onSubmit: (v: NameValues) => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NameValues>({ resolver: zodResolver(nameSchema), values: { name: defaultName }, resetOptions: { keepDirtyValues: true } })

  return (
    <OnboardingCard>
      <StepProgress step={1} />
      <div className="mx-auto mt-4 w-56 sm:w-64">
        <ProfileArt />
      </div>
      <div className="text-center">
        <StepTitle>Primero, conozcámonos</StepTitle>
        <p className="mt-2 text-lg text-ink-2">Personalicemos tu experiencia.</p>
      </div>
      <form className="mt-7 flex flex-col gap-6" noValidate onSubmit={handleSubmit(onSubmit)}>
        <TextField
          label="¿Cómo te gustaría que te llamemos?"
          placeholder="Ej. Carlos"
          autoComplete="given-name"
          autoCapitalize="words"
          leading={<User className="size-5" aria-hidden="true" />}
          error={errors.name?.message}
          {...register('name')}
        />
        <Button type="submit" block loading={saving} iconRight={<ArrowRight className="size-5" aria-hidden="true" />}>
          Continuar
        </Button>
      </form>
    </OnboardingCard>
  )
}
