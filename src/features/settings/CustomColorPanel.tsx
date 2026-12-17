import { Info } from 'lucide-react'
import { useId, useState } from 'react'
import { TextField } from '@/components/forms/Field'
import { deriveCustomAppColor } from '@/lib/appColors'
import { normalizeHex } from '@/lib/color'

interface CustomColorPanelProps {
  value: string
  onChange: (hex: string) => void
}

/**
 * Color propio de la app: selector completo del sistema + código del color.
 * El cambio se ve al instante en toda la app (incluida la vista previa de abajo).
 */
export function CustomColorPanel({ value, onChange }: CustomColorPanelProps) {
  const pickerId = useId()
  const [draft, setDraft] = useState(value.toUpperCase())
  const [error, setError] = useState<string>()
  const current = normalizeHex(value) ?? '#000000'
  const { light, adjusted } = deriveCustomAppColor(current)

  const pick = (hex: string) => {
    onChange(hex)
    setDraft(hex.toUpperCase())
    setError(undefined)
  }

  const commitDraft = () => {
    const hex = normalizeHex(draft)
    if (hex) pick(hex)
    else setError('Escribe un código como #E91E63')
  }

  return (
    <div className="mt-5 flex flex-col gap-5 rounded-2xl bg-surface-2 p-4 sm:p-5">
      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-[auto_1fr]">
        <div className="flex flex-col gap-2">
          <label htmlFor={pickerId} className="text-[0.9375rem] font-semibold text-ink">
            Tu color
          </label>
          <input
            id={pickerId}
            type="color"
            value={current}
            onChange={(e) => pick(e.target.value)}
            className="h-14 w-full cursor-pointer rounded-control border border-line-strong bg-surface p-1.5 sm:w-28"
          />
        </div>
        <TextField
          label="Código del color"
          value={draft}
          maxLength={7}
          autoComplete="off"
          spellCheck={false}
          error={error}
          hint="Por ejemplo, #E91E63. Lo encuentras en tu logotipo o tu marca."
          onChange={(e) => {
            const v = e.target.value
            setDraft(v)
            setError(undefined)
            // Con los 6 dígitos completos se aplica al instante
            if (/^#?[0-9a-f]{6}$/i.test(v.trim())) onChange(normalizeHex(v) as string)
          }}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commitDraft()
            }
          }}
        />
      </div>

      {adjusted && (
        <p className="flex items-start gap-2 rounded-2xl bg-info-soft p-3 text-[0.9375rem] text-info-ink" role="status">
          <Info className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <span>
            Lo oscurecimos un poco (<strong className="font-semibold">{light.primary.toUpperCase()}</strong>) para que el texto se lea bien sobre él.
          </span>
        </p>
      )}

      <div>
        <p className="text-[0.9375rem] font-semibold text-ink">Así se verá</p>
        <div className="mt-2 flex flex-wrap items-center gap-3 rounded-2xl bg-surface p-4" aria-hidden="true">
          <span className="inline-flex h-11 items-center rounded-full bg-primary px-5 font-semibold text-on-primary">Botón</span>
          <span className="inline-flex h-8 items-center rounded-full bg-primary-soft px-3 text-sm font-semibold text-primary-ink">Etiqueta</span>
          <span className="font-semibold text-primary underline underline-offset-4">Enlace</span>
        </div>
        <p className="mt-2 text-sm text-ink-2">En el tema oscuro usamos una versión más clara del mismo color.</p>
      </div>
    </div>
  )
}
