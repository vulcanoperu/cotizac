import { zodResolver } from '@hookform/resolvers/zod'
import { Mail } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { TextField } from '@/components/forms/Field'
import { QuoteAccessArt } from '@/components/illustrations/AuthIllustrations'
import { Button } from '@/components/ui/Button'
import { AppError, toUserError } from '@/lib/errors'
import { authErrorFromUrl, signIn } from '@/services/auth'
import { useSession } from '@/stores/session'
import { AuthShell } from './AuthShell'
import { AuthFooter, FormAlert, GoogleButton, OrDivider, PasswordField, TextLink } from './components'
import { loginSchema, type LoginValues } from './schemas'

export default function LoginPage() {
  const status = useSession((s) => s.status)
  const setPendingSignup = useSession((s) => s.setPendingSignup)
  const navigate = useNavigate()
  const location = useLocation()
  const [loading, setLoading] = useState(false)
  // Un acceso con Google fallido vuelve aquí con el motivo en la dirección.
  const [error, setError] = useState<{ title: string; message: string } | null>(() => {
    const fromUrl = authErrorFromUrl()
    return fromUrl ? { title: fromUrl.title, message: fromUrl.message } : null
  })
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: (location.state as { email?: string } | null)?.email ?? '', password: '' },
  })

  if (status === 'signedIn') return <Navigate to="/" replace />

  const onSubmit = async (v: LoginValues) => {
    setLoading(true)
    setError(null)
    try {
      await signIn(v.email, v.password)
      navigate('/', { replace: true })
    } catch (e) {
      if (e instanceof AppError && e.code === 'email_not_confirmed') {
        setPendingSignup({ name: '', email: v.email.trim() })
        navigate('/verificar-correo')
        return
      }
      setError(toUserError(e))
      setLoading(false)
    }
  }

  return (
    <AuthShell art={<QuoteAccessArt />} title="Bienvenido de nuevo" subtitle="Ingresa para continuar con tu negocio.">
      <form className="flex flex-col gap-4" noValidate onSubmit={handleSubmit(onSubmit)}>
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
        <div>
          <PasswordField label="Contraseña" autoComplete="current-password" placeholder="Tu contraseña" error={errors.password?.message} {...register('password')} />
          <div className="flex justify-end">
            <TextLink to="/recuperar">¿Olvidaste tu contraseña?</TextLink>
          </div>
        </div>
        <Button type="submit" block loading={loading}>
          Ingresar
        </Button>
      </form>

      <OrDivider />
      <GoogleButton />

      <AuthFooter>
        ¿Aún no tienes cuenta? <TextLink to="/registro">Crear cuenta</TextLink>
      </AuthFooter>
    </AuthShell>
  )
}
