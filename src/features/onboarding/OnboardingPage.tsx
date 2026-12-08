import { AnimatePresence, m } from 'motion/react'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { RouteLoading } from '@/app/routes/RouteStates'
import { ErrorState } from '@/components/feedback/States'
import { stepVariants } from '@/components/motion/tokens'
import { useCompany, useCompleteOnboarding, useProfile, useUpdateCompany, useUpdateProfile } from '@/features/settings/hooks'
import { DEFAULT_DOCUMENT_COLOR, DOCUMENT_PALETTE } from '@/lib/documentColors'
import { toUserError } from '@/lib/errors'
import { useSession } from '@/stores/session'
import { toast } from '@/stores/toasts'
import { OnboardingBackdrop } from './OnboardingShell'
import type { BusinessStepValues, NameValues, PersonalizeValues } from './schemas'
import { BusinessStep } from './steps/BusinessStep'
import { DoneStep, type SetupSummary } from './steps/DoneStep'
import { NameStep } from './steps/NameStep'
import { PersonalizeStep } from './steps/PersonalizeStep'
import { WelcomeStep } from './steps/WelcomeStep'

/** 0 bienvenida · 1 nombre · 2 negocio · 3 personalización · 4 listo */
type Step = 0 | 1 | 2 | 3 | 4

/**
 * Configuración inicial. Cada paso guarda lo suyo al continuar (perfil, negocio,
 * personalización), así nada se pierde si el usuario cierra a mitad de camino.
 */
export default function OnboardingPage() {
  const status = useSession((s) => s.status)
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>(0)
  const [dir, setDir] = useState(1)
  const [summary, setSummary] = useState<SetupSummary>({ name: '', tradeName: '', personalization: '' })

  const { data: confirmed, isPlaceholderData, isError, error, refetch } = useProfile()
  // Aquí se decide a dónde ir: esperar el perfil confirmado por el servidor (no el recordado).
  const profile = isPlaceholderData ? undefined : confirmed
  const { data: company } = useCompany()
  const updateProfile = useUpdateProfile()
  const updateCompany = useUpdateCompany()
  const completeOnboarding = useCompleteOnboarding()

  if (status === 'loading') return <RouteLoading />
  if (status === 'signedOut') return <Navigate to="/login" replace />
  if (!profile)
    return isError ? (
      <OnboardingBackdrop>
        <ErrorState error={error} onRetry={() => void refetch()} />
      </OnboardingBackdrop>
    ) : (
      <RouteLoading />
    )
  if (profile.onboarded && step === 0) return <Navigate to="/" replace />

  const go = (next: Step) => {
    setDir(next > step ? 1 : -1)
    setStep(next)
    window.scrollTo({ top: 0 })
  }

  const run = async (action: () => Promise<unknown>, next: Step) => {
    try {
      await action()
      go(next)
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  }

  const saveName = (v: NameValues) =>
    void run(async () => {
      const saved = await updateProfile.mutateAsync({ fullName: v.name })
      setSummary((s) => ({ ...s, name: saved.fullName }))
    }, 2)

  const saveBusiness = (v: BusinessStepValues) =>
    void run(async () => {
      const saved = await updateCompany.mutateAsync(v)
      setSummary((s) => ({ ...s, tradeName: saved.tradeName }))
    }, 3)

  const savePersonalization = (v: PersonalizeValues) =>
    void run(async () => {
      const saved = await updateCompany.mutateAsync({ logoDataUrl: v.logoDataUrl, brandColor: v.brandColor })
      const colorName = DOCUMENT_PALETTE[saved.brandColor].label.toLowerCase()
      setSummary((s) => ({ ...s, personalization: saved.logoDataUrl ? `Logotipo y color ${colorName}` : `Color ${colorName} (sin logotipo)` }))
      // La configuración inicial queda completa al llegar a "¡Todo está listo!".
      await completeOnboarding.mutateAsync()
    }, 4)

  const finish = () => navigate('/', { replace: true })

  const business: BusinessStepValues = {
    tradeName: company?.tradeName ?? '',
    ruc: company?.ruc ?? '',
    phone: company?.phone ?? '',
    email: company?.email ?? '',
  }

  return (
    <OnboardingBackdrop>
      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <m.div key={step} custom={dir} variants={stepVariants} initial="enter" animate="center" exit="exit" className="flex w-full justify-center">
          {step === 0 && <WelcomeStep onStart={() => go(1)} />}
          {step === 1 && <NameStep defaultName={profile.fullName} saving={updateProfile.isPending} onSubmit={saveName} />}
          {step === 2 && <BusinessStep defaults={business} saving={updateCompany.isPending} onBack={() => go(1)} onSubmit={saveBusiness} />}
          {step === 3 && (
            <PersonalizeStep
              tradeName={summary.tradeName || business.tradeName}
              defaults={{ logoDataUrl: company?.logoDataUrl ?? null, brandColor: company?.brandColor ?? DEFAULT_DOCUMENT_COLOR }}
              saving={updateCompany.isPending || completeOnboarding.isPending}
              onBack={() => go(2)}
              onSubmit={savePersonalization}
            />
          )}
          {step === 4 && <DoneStep summary={summary} onFinish={finish} />}
        </m.div>
      </AnimatePresence>
    </OnboardingBackdrop>
  )
}
