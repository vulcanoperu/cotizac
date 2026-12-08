import { CircleAlert, Eye, EyeOff, Info, Lock } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { TextField, type TextFieldProps } from '@/components/forms/Field'
import { Button } from '@/components/ui/Button'
import { toUserError } from '@/lib/errors'
import { signInWithGoogle } from '@/services/auth'
import { cn } from '@/utils/cn'

/** Campo de contraseña con botón para mostrar/ocultar. */
export function PasswordField(props: Omit<TextFieldProps, 'type' | 'leading' | 'trailing'>) {
  const [visible, setVisible] = useState(false)
  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      leading={<Lock className="size-5" aria-hidden="true" />}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((s) => !s)}
          className="flex size-11 items-center justify-center rounded-xl text-ink-2 hover:bg-surface-2 hover:text-ink"
          aria-label={visible ? `Ocultar ${props.label.toLowerCase()}` : `Mostrar ${props.label.toLowerCase()}`}
          aria-pressed={visible}
        >
          {visible ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
        </button>
      }
    />
  )
}

/** Separador "o" entre el formulario y el acceso con Google. */
export function OrDivider() {
  return (
    <div className="my-4 flex items-center gap-4 text-ink-3" role="separator" aria-label="o">
      <span className="h-px flex-1 bg-line" />
      <span className="text-[0.9375rem] font-medium" aria-hidden="true">
        o
      </span>
      <span className="h-px flex-1 bg-line" />
    </div>
  )
}

/** Logotipo oficial "G" de Google (uso permitido en botones de acceso con Google). */
function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" className="size-6 shrink-0" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

/** El acceso con Google se activa con VITE_GOOGLE_AUTH_ENABLED=true (requiere configurarlo en Supabase Auth). */
const GOOGLE_ENABLED = import.meta.env.VITE_GOOGLE_AUTH_ENABLED === 'true'

/** "Continuar con Google". Si aún no está configurado, lo explica en lugar de fallar. */
export function GoogleButton() {
  const [notice, setNotice] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const onClick = async () => {
    if (!GOOGLE_ENABLED) {
      setNotice('El acceso con Google aún no está disponible. Por ahora ingresa con tu correo y contraseña.')
      return
    }
    setLoading(true)
    try {
      await signInWithGoogle()
    } catch (e) {
      setNotice(toUserError(e).message)
      setLoading(false)
    }
  }
  return (
    <div>
      <Button variant="secondary" block icon={<GoogleG />} className="border-primary/45" loading={loading} onClick={() => void onClick()}>
        Continuar con Google
      </Button>
      <div role="status" aria-live="polite">
        {notice && (
          <p className="mt-3 flex items-start gap-2 rounded-2xl bg-info-soft px-4 py-3 text-left text-[0.9375rem] text-info-ink">
            <Info className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </p>
        )}
      </div>
    </div>
  )
}

/** Enlace de texto con área táctil cómoda (≥ 44 px). */
export function TextLink({ className, children, ...rest }: LinkProps & { children: ReactNode }) {
  return (
    <Link
      className={cn('inline-flex min-h-11 items-center rounded-xl px-1.5 font-bold text-primary underline-offset-4 hover:underline', className)}
      {...rest}
    >
      {children}
    </Link>
  )
}

/** Pie de tarjeta: "¿Aún no tienes cuenta? Crear cuenta". */
export function AuthFooter({ children }: { children: ReactNode }) {
  return <p className="mt-4 flex flex-wrap items-center justify-center text-center text-[0.9375rem] text-ink-2 sm:text-base">{children}</p>
}

/** Mensaje de error de un formulario de acceso (título + explicación). */
export function FormAlert({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="alert" className="flex gap-3 rounded-[20px] bg-danger-soft p-4 text-danger-ink">
      <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <p>
        <strong className="font-bold">{title}</strong> {children}
      </p>
    </div>
  )
}
