import { zodResolver } from '@hookform/resolvers/zod'
import { Mail, User } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate, Link } from 'react-router'
import { TextField } from '@/components/forms/Field'
import { NewAccountArt } from '@/components/illustrations/AuthIllustrations'
import { Button } from '@/components/ui/Button'
import { toUserError } from '@/lib/errors'
import { signUp } from '@/services/auth'
import { useSession } from '@/stores/session'
import { AuthShell } from './AuthShell'
import { AuthFooter, FormAlert, GoogleButton, OrDivider, PasswordField, TextLink } from './components'
import { PASSWORD_MIN, signupSchema, type SignupValues } from './schemas'

export default function SignupPage() {
  const status = useSession((s) => s.status)
  const pendingSignup = useSession((s) => s.pendingSignup)
  const setPendingSignup = useSession((s) => s.setPendingSignup)
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<{ title: string; message: string } | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    // "Cambiar dirección de correo" vuelve aquí con los datos ya escritos.
    defaultValues: { name: pendingSignup?.name ?? '', email: pendingSignup?.email ?? '', password: '', confirm: '' },
  })

  if (status === 'signedIn') return <Navigate to="/" replace />

  const onSubmit = async (v: SignupValues) => {
    setLoading(true)
    setError(null)
    try {
      await signUp({ name: v.name, email: v.email, password: v.password })
      setPendingSignup({ name: v.name.trim(), email: v.email.trim() })
      navigate('/verificar-correo')
    } catch (e) {
      setError(toUserError(e))
      setLoading(false)
    }
  }

  return (
    <AuthShell art={<NewAccountArt />} title="Crea tu cuenta" subtitle="Empieza en pocos pasos para crear tus cotizaciones.">
      <form className="flex flex-col gap-5" noValidate onSubmit={handleSubmit(onSubmit)}>
        {error && <FormAlert title={error.title}>{error.message}</FormAlert>}
        <TextField
          label="Nombre completo"
          autoComplete="name"
          autoCapitalize="words"
          placeholder="Tu nombre y apellido"
          leading={<User className="size-5" aria-hidden="true" />}
          error={errors.name?.message}
          {...register('name')}
        />
        <TextField
          label="Correo electrónico"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="nombre@correo.com"
          hint="Te enviaremos un enlace para confirmarlo."
          leading={<Mail className="size-5" aria-hidden="true" />}
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label="Contraseña"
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
          Crear cuenta
        </Button>
      </form>

      <OrDivider />
      <GoogleButton />

      <p className="mt-4 text-center text-sm text-ink-2">
        Al crear tu cuenta aceptas las{' '}
        <Link to="/terminos" className="font-semibold text-primary underline underline-offset-2">
          Condiciones del servicio
        </Link>{' '}
        y la{' '}
        <Link to="/privacidad" className="font-semibold text-primary underline underline-offset-2">
          Política de Privacidad
        </Link>
        .
      </p>

      <AuthFooter>
        ¿Ya tienes cuenta? <TextLink to="/login">Iniciar sesión</TextLink>
      </AuthFooter>
    </AuthShell>
  )
}
