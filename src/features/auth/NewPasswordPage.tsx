import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { RouteLoading } from '@/app/routes/RouteStates'
import { NewPasswordArt } from '@/components/illustrations/AuthIllustrations'
import { Button, ButtonLink } from '@/components/ui/Button'
import { toUserError } from '@/lib/errors'
import { signOut, updatePassword } from '@/services/auth'
import { useSession } from '@/stores/session'
import { toast } from '@/stores/toasts'
import { AuthShell } from './AuthShell'
import { FormAlert, OrDivider, PasswordField, TextLink } from './components'
import { newPasswordSchema, PASSWORD_MIN, type NewPasswordValues } from './schemas'

/**
 * Destino del enlace de recuperación. Solo acepta la sesión temporal que crea
 * Supabase Auth al abrir ese enlace (evento PASSWORD_RECOVERY).
 */
export default function NewPasswordPage() {
  const status = useSession((s) => s.status)
  const recovery = useSession((s) => s.recovery)
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<{ title: string; message: string } | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NewPasswordValues>({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: '', confirm: '' } })

  if (status === 'loading') return <RouteLoading />

  // Mientras se guarda, la sesión se cierra a propósito: no mostrar "enlace vencido".
  if (!loading && (!recovery || status !== 'signedIn')) {
    return (
      <AuthShell art={<NewPasswordArt />} title="Este enlace ya no sirve" subtitle="Puede que haya vencido o que ya lo hayas usado.">
        <div className="flex flex-col gap-4">
          <ButtonLink to="/recuperar" block>
            Pedir un enlace nuevo
          </ButtonLink>
          <div className="flex justify-center">
            <TextLink to="/login">Volver a iniciar sesión</TextLink>
          </div>
        </div>
      </AuthShell>
    )
  }

  const onSubmit = async (v: NewPasswordValues) => {
    setLoading(true)
    setError(null)
    try {
      await updatePassword(v.password)
      await signOut()
      toast.success('Tu contraseña se guardó', 'Ya puedes ingresar con tu nueva contraseña.')
      navigate('/login', { replace: true })
    } catch (e) {
      setError(toUserError(e))
      setLoading(false)
    }
  }

  return (
    <AuthShell art={<NewPasswordArt />} title="Crea una nueva contraseña" subtitle="Elige una contraseña segura para continuar.">
      <form className="flex flex-col gap-5" noValidate onSubmit={handleSubmit(onSubmit)}>
        {error && <FormAlert title={error.title}>{error.message}</FormAlert>}
        <PasswordField
          label="Nueva contraseña"
          autoComplete="new-password"
          placeholder="Crea una contraseña"
          hint={`Usa al menos ${PASSWORD_MIN} caracteres. Puedes combinar letras y números.`}
          error={errors.password?.message}
          {...register('password')}
        />
        <PasswordField
          label="Confirmar contraseña"
          autoComplete="new-password"
          placeholder="Escríbela otra vez"
          error={errors.confirm?.message}
          {...register('confirm')}
        />
        <Button type="submit" block loading={loading} className="mt-1">
          Guardar contraseña
        </Button>
      </form>

      <OrDivider />
      <div className="flex justify-center">
        <TextLink to="/login">Volver a iniciar sesión</TextLink>
      </div>
    </AuthShell>
  )
}
