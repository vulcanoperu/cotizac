import { zodResolver } from '@hookform/resolvers/zod'
import { Mail, MailCheck } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { TextField } from '@/components/forms/Field'
import { RecoverArt } from '@/components/illustrations/AuthIllustrations'
import { Button } from '@/components/ui/Button'
import { toUserError } from '@/lib/errors'
import { sendRecoveryEmail } from '@/services/auth'
import { AuthShell } from './AuthShell'
import { FormAlert, TextLink } from './components'
import { recoverSchema, type RecoverValues } from './schemas'

export default function RecoverPage() {
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<{ title: string; message: string } | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RecoverValues>({ resolver: zodResolver(recoverSchema), defaultValues: { email: '' } })

  const onSubmit = async (v: RecoverValues) => {
    setLoading(true)
    setError(null)
    try {
      await sendRecoveryEmail(v.email)
      setSentTo(v.email.trim())
    } catch (e) {
      setError(toUserError(e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell art={<RecoverArt />} title="Recupera tu contraseña" subtitle="Te enviaremos un enlace para restablecerla.">
      {sentTo ? (
        <div className="flex flex-col gap-4">
          <div role="status" className="flex gap-3 rounded-[20px] bg-success-soft p-4 text-success-ink">
            <MailCheck className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
            <p>
              <strong className="font-bold">Revisa tu correo.</strong> Si <strong className="font-bold break-all">{sentTo}</strong> tiene una cuenta,
              recibirás un enlace para crear una contraseña nueva.
            </p>
          </div>
          <Button variant="ghost" block onClick={() => setSentTo(null)}>
            Usar otro correo
          </Button>
        </div>
      ) : (
        <form className="flex flex-col gap-5" noValidate onSubmit={handleSubmit(onSubmit)}>
          {error && <FormAlert title={error.title}>{error.message}</FormAlert>}
          <TextField
            label="Correo electrónico"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="nombre@correo.com"
            leading={<Mail className="size-5" aria-hidden="true" />}
            error={errors.email?.message}
            {...register('email')}
          />
          <Button type="submit" block loading={loading} className="mt-1">
            Enviar enlace
          </Button>
        </form>
      )}

      <div className="mt-4 flex justify-center">
        <TextLink to="/login">Volver a iniciar sesión</TextLink>
      </div>
      <p className="mt-5 border-t border-line pt-5 text-center text-[0.9375rem] text-ink-2">Revisa también tu carpeta de spam.</p>
    </AuthShell>
  )
}
