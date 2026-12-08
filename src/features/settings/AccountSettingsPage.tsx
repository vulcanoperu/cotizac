import { zodResolver } from '@hookform/resolvers/zod'
import { Check, KeyRound, LogOut, Mail } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { TextField } from '@/components/forms/Field'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { toUserError } from '@/lib/errors'
import { useSignOut } from '@/features/auth/hooks'
import { sendRecoveryEmail } from '@/services/auth'
import { toast } from '@/stores/toasts'
import { useProfile, useUpdateProfile } from './hooks'

const schema = z.object({ fullName: z.string().trim().min(2, { error: 'Escribe tu nombre.' }).max(80) })

export default function AccountSettingsPage() {
  const { data: profile, isLoading } = useProfile()
  const update = useUpdateProfile()
  const signOut = useSignOut()
  const [sendingLink, setSendingLink] = useState(false)
  const { register, handleSubmit, reset, formState } = useForm<{ fullName: string }>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (profile) reset({ fullName: profile.fullName })
  }, [profile, reset])

  const onSubmit = handleSubmit(async (v) => {
    try {
      const saved = await update.mutateAsync(v)
      reset({ fullName: saved.fullName })
      toast.success('¡Todo listo!', 'Actualizamos tu nombre.')
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  })

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader back={{ to: '/configuracion', label: 'Configuración' }} title="Mi cuenta" />
      {isLoading || !profile ? (
        <Skeleton className="h-72 rounded-card" />
      ) : (
        <div className="flex flex-col gap-4">
          <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6 rounded-card border border-line/70 bg-surface p-5 shadow-soft sm:p-8">
            <TextField label="Tu nombre" autoComplete="name" error={formState.errors.fullName?.message} {...register('fullName')} />
            <TextField label="Correo electrónico" value={profile.email} readOnly leading={<Mail className="size-5" aria-hidden="true" />} hint="Con este correo ingresas a Cotiza." className="bg-surface-2" />
            <div className="flex justify-end">
              <Button type="submit" disabled={!formState.isDirty} loading={update.isPending} icon={<Check className="size-5" aria-hidden="true" />} className="w-full sm:w-auto">
                Guardar
              </Button>
            </div>
          </form>
          <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-start gap-3">
              <KeyRound className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <p className="text-ink-2">
                <strong className="text-ink">Contraseña:</strong> te enviaremos un enlace a {profile.email} para que crees una nueva.
              </p>
            </div>
            <Button
              variant="secondary"
              size="md"
              loading={sendingLink}
              onClick={async () => {
                setSendingLink(true)
                try {
                  await sendRecoveryEmail(profile.email)
                  toast.success('Revisa tu correo', 'Te enviamos un enlace para cambiar tu contraseña.')
                } catch (e) {
                  const err = toUserError(e)
                  toast.error(err.title, err.message)
                } finally {
                  setSendingLink(false)
                }
              }}
            >
              Cambiar contraseña
            </Button>
          </Card>
          <Button
            variant="danger"
            block
            icon={<LogOut className="size-5" aria-hidden="true" />}
            onClick={() => void signOut()}
          >
            Cerrar sesión
          </Button>
        </div>
      )}
    </div>
  )
}
