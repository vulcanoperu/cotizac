import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, ArrowRight, Mail, Phone, Store } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { DocumentNumberField } from '@/components/forms/DocumentNumberField'
import { TextField } from '@/components/forms/Field'
import { StoreArt } from '@/components/illustrations/OnboardingIllustrations'
import { Button } from '@/components/ui/Button'
import { OnboardingCard, StepProgress, StepTitle } from '../OnboardingShell'
import { businessStepSchema, type BusinessStepValues } from '../schemas'

interface Props {
  defaults: BusinessStepValues
  saving: boolean
  onBack: () => void
  onSubmit: (v: BusinessStepValues) => void
}

export function BusinessStep({ defaults, saving, onBack, onSubmit }: Props) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<BusinessStepValues>({ resolver: zodResolver(businessStepSchema), values: defaults, resetOptions: { keepDirtyValues: true } })
  const ruc = useWatch({ control, name: 'ruc' }) ?? ''

  return (
    <OnboardingCard wide>
      <StepProgress step={2} />
      <div className="mt-6 grid grid-cols-1 items-center gap-6 lg:mt-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-12">
        <div className="mx-auto w-48 sm:w-64 lg:w-full">
          <StoreArt />
        </div>
        <div className="min-w-0">
          <StepTitle className="text-center lg:text-left lg:text-[2.125rem]">Cuéntanos sobre tu negocio</StepTitle>
          <p className="mt-2 text-center text-lg text-ink-2 lg:text-left">Solo lo necesario para empezar. Aparecerá en tus cotizaciones.</p>
          <form id="onboarding-business" className="mt-6 flex flex-col gap-5" noValidate onSubmit={handleSubmit(onSubmit)}>
            <TextField
              label="Nombre del negocio"
              placeholder="Ej. Comercial Lima"
              autoComplete="organization"
              leading={<Store className="size-5" aria-hidden="true" />}
              error={errors.tradeName?.message}
              {...register('tradeName')}
            />
            <DocumentNumberField label="RUC" optional docType="ruc" value={ruc} error={errors.ruc?.message} {...register('ruc')} />
            <TextField
              label="Teléfono comercial"
              optional
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="987 654 321"
              leading={<Phone className="size-5" aria-hidden="true" />}
              error={errors.phone?.message}
              {...register('phone')}
            />
            <TextField
              label="Correo comercial"
              optional
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="ventas@minegocio.pe"
              leading={<Mail className="size-5" aria-hidden="true" />}
              error={errors.email?.message}
              {...register('email')}
            />
          </form>
        </div>
      </div>
      <div className="mx-auto mt-8 flex max-w-xl flex-col-reverse gap-3 sm:flex-row">
        <Button variant="secondary" className="sm:flex-1" onClick={onBack} icon={<ArrowLeft className="size-5" aria-hidden="true" />}>
          Atrás
        </Button>
        <Button type="submit" form="onboarding-business" className="sm:flex-[1.3]" loading={saving} iconRight={<ArrowRight className="size-5" aria-hidden="true" />}>
          Continuar
        </Button>
      </div>
    </OnboardingCard>
  )
}
