import { Mail } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { VerifyEmailArt } from '@/components/illustrations/AuthIllustrations'
import { Button } from '@/components/ui/Button'
import { toUserError } from '@/lib/errors'
import { resendSignupEmail } from '@/services/auth'
import { useSession } from '@/stores/session'
import { AuthShell } from './AuthShell'
import { FormAlert, TextLink } from './components'

const RESEND_WAIT_SECONDS = 60

/**
 * Espera la verificación del correo. El enlace del correo abre /bienvenida con
 * la sesión ya iniciada; si se abre en otro dispositivo, aquí basta con ingresar.
 */
export default function VerifyEmailPage() {
  const status = useSession((s) => s.status)
  const pendingSignup = useSession((s) => s.pendingSignup)
  const navigate = useNavigate()
  const [sending, setSending] = useState(false)
  const [wait, setWait] = useState(0)
  const [resent, setResent] = useState(false)
  const [error, setError] = useState<{ title: string; message: string } | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearInterval(timer.current), [])

  if (status === 'signedIn') return <Navigate to="/" replace />
  if (!pendingSignup) return <Navigate to="/registro" replace />

  const startWait = () => {
    setWait(RESEND_WAIT_SECONDS)
    window.clearInterval(timer.current)
    timer.current = window.setInterval(() => {
      setWait((s) => {
        if (s <= 1) window.clearInterval(timer.current)
        return Math.max(0, s - 1)
      })
    }, 1000)
  }

  const resend = async () => {
    setSending(true)
    setError(null)
    try {
      await resendSignupEmail(pendingSignup.email)
      setResent(true)
      startWait()
    } catch (e) {
      setError(toUserError(e))
    } finally {
      setSending(false)
    }
  }

  return (
    <AuthShell art={<VerifyEmailArt />} title="Verifica tu correo" subtitle="Te enviamos un enlace de confirmación para activar tu cuenta.">
      <div className="flex justify-center">
        <p className="inline-flex max-w-full items-center gap-3 rounded-full border border-line-strong bg-surface-2 px-5 py-3 text-ink">
          <Mail className="size-5 shrink-0 text-ink-2" aria-hidden="true" />
          <span className="sr-only">Correo: </span>
          <span className="min-w-0 font-medium break-all">{pendingSignup.email}</span>
        </p>
      </div>

      <p className="mt-6 text-center text-ink-2">Abre el correo y pulsa el enlace. Te llevará directo a configurar tu negocio.</p>

      {error && (
        <div className="mt-4">
          <FormAlert title={error.title}>{error.message}</FormAlert>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3">
        <Button block onClick={() => navigate('/login', { state: { email: pendingSignup.email } })}>
          Ya verifiqué mi correo
        </Button>
        <Button variant="secondary" block className="border-primary/45" loading={sending} disabled={wait > 0} onClick={() => void resend()}>
          {wait > 0 ? `Reenviar correo (espera ${wait} s)` : 'Reenviar correo'}
        </Button>
      </div>

      <div role="status" aria-live="polite" className="text-center">
        {resent && wait > RESEND_WAIT_SECONDS - 5 && <p className="mt-3 text-[0.9375rem] font-medium text-success-ink">Listo. Te enviamos otro correo.</p>}
      </div>

      <div className="mt-3 flex justify-center">
        <TextLink to="/registro">Cambiar dirección de correo</TextLink>
      </div>
      <p className="mt-5 border-t border-line pt-5 text-center text-[0.9375rem] text-ink-2">Revisa también tu carpeta de spam.</p>
    </AuthShell>
  )
}
