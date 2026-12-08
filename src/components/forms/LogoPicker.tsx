import { ImagePlus, Trash2 } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { compressLogo, LogoError } from '@/lib/images/compressLogo'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'

interface LogoPickerProps {
  value: string | null
  onChange: (dataUrl: string | null) => void
  /** `compact`: recuadro punteado de una línea (configuración inicial) */
  variant?: 'default' | 'compact'
  disabled?: boolean
}

/** Selector de logotipo con vista previa, compresión y mensajes claros. */
export function LogoPicker({ value, onChange, variant = 'default', disabled }: LogoPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const id = useId()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      onChange(await compressLogo(file))
    } catch (e) {
      setError(e instanceof LogoError ? e.message : 'No pudimos procesar la imagen. Prueba con otra.')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const fileInput = (
    <input
      ref={inputRef}
      id={id}
      type="file"
      accept="image/png,image/jpeg,image/webp"
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
      onChange={(e) => void onFile(e.target.files?.[0])}
    />
  )

  if (variant === 'compact') {
    return (
      <div className="flex flex-col gap-2">
        {fileInput}
        <div className="flex items-stretch gap-2">
          <button
            type="button"
            disabled={disabled || busy}
            onClick={() => inputRef.current?.click()}
            className="flex min-h-20 min-w-0 flex-1 items-center gap-4 rounded-[20px] border-2 border-dashed border-primary/45 bg-primary-softer/60 px-4 py-3 text-left transition-colors hover:bg-primary-softer disabled:cursor-not-allowed disabled:opacity-55"
          >
            <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white text-primary">
              {busy ? (
                <Spinner className="size-6" />
              ) : value ? (
                <img src={value} alt="" className="size-full object-contain p-1.5" />
              ) : (
                <ImagePlus className="size-7" aria-hidden="true" />
              )}
            </span>
            <span className="min-w-0">
              <span className="block text-lg font-bold text-primary-ink">{value ? 'Cambiar logotipo' : 'Agregar logotipo'}</span>
              <span className="block text-[0.9375rem] text-ink-2">Opcional · PNG o JPG</span>
            </span>
          </button>
          {value && (
            <Button variant="ghost" size="sm" className="h-auto" disabled={disabled} data-sound="trash" onClick={() => onChange(null)} icon={<Trash2 className="size-4" aria-hidden="true" />}>
              Quitar
            </Button>
          )}
        </div>
        {error && (
          <p role="alert" className="text-[0.9375rem] font-medium text-danger">
            {error}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <span id={`${id}-label`} className="flex items-baseline gap-2 text-[0.9375rem] font-semibold text-ink">
        Logotipo <span className="text-sm font-medium text-ink-3">(opcional)</span>
      </span>
      <div className="flex items-center gap-4">
        <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-[20px] border border-dashed border-line-strong bg-white">
          {value ? (
            <img src={value} alt="Vista previa del logotipo" className="size-full object-contain p-2" />
          ) : (
            <ImagePlus className="size-8 text-ink-3" aria-hidden="true" />
          )}
        </div>
        <div className="flex flex-col gap-2">
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            aria-labelledby={`${id}-label`}
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
          <Button variant="secondary" size="md" loading={busy} onClick={() => inputRef.current?.click()} icon={<ImagePlus className="size-5" aria-hidden="true" />}>
            {value ? 'Cambiar logotipo' : 'Subir logotipo'}
          </Button>
          {value && (
            <Button variant="ghost" size="sm" data-sound="trash" onClick={() => onChange(null)} icon={<Trash2 className="size-4" aria-hidden="true" />}>
              Quitar
            </Button>
          )}
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-[0.9375rem] font-medium text-danger">
          {error}
        </p>
      ) : (
        <p className="text-[0.9375rem] text-ink-2">PNG o JPG. Lo optimizamos automáticamente para que cargue rápido.</p>
      )}
    </div>
  )
}
