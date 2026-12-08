import { zodResolver } from '@hookform/resolvers/zod'
import { Check } from 'lucide-react'
import { useEffect } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { DecimalField } from '@/components/forms/DecimalField'
import { TextArea, TextField } from '@/components/forms/Field'
import { Segmented } from '@/components/forms/Segmented'
import { LeaveGuard } from '@/components/feedback/LeaveGuard'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatQuotationNumber } from '@/features/quotations/rules'
import { toDecimal } from '@/lib/currency/money'
import { toUserError } from '@/lib/errors'
import { toast } from '@/stores/toasts'
import { useQuotationNumbering, useQuoteSettings, useSetStartNumber, useUpdateQuoteSettings } from './hooks'

const schema = z.object({
  defaultCurrency: z.enum(['PEN', 'USD']),
  taxMode: z.enum(['excluded', 'included', 'none']),
  taxRate: z.string().refine((v) => v !== '' && toDecimal(v).lessThanOrEqualTo(100), { error: 'Escribe una tasa entre 0 y 100.' }),
  numberPrefix: z
    .string()
    .trim()
    .max(8, { error: 'Usa como máximo 8 caracteres.' })
    .regex(/^[A-Za-z0-9-]*$/, { error: 'Usa solo letras, números o guiones.' }),
  startNumber: z.coerce
    .number<string | number>({ error: 'Escribe un número.' })
    .int({ error: 'Escribe un número entero.' })
    .min(1, { error: 'Empieza en 1 o más.' })
    .max(999999, { error: 'Como máximo 999999.' }),
  validityDays: z.coerce.number<string | number>().int({ error: 'Escribe un número entero de días.' }).min(1, { error: 'Al menos 1 día.' }).max(365, { error: 'Como máximo 365 días.' }),
  defaultTerms: z.string().max(800),
  paymentMethod: z.string().max(400),
  defaultNotes: z.string().max(400),
})
type Values = z.input<typeof schema>
type Output = z.output<typeof schema>

export default function QuoteSettingsPage() {
  const { data, isLoading } = useQuoteSettings()
  const { data: numbering, isLoading: loadingNumbering } = useQuotationNumbering()
  const update = useUpdateQuoteSettings()
  const setStart = useSetStartNumber()
  const form = useForm<Values, unknown, Output>({ resolver: zodResolver(schema) })
  const { register, control, handleSubmit, reset, formState } = form
  const taxMode = useWatch({ control, name: 'taxMode' })
  const prefix = useWatch({ control, name: 'numberPrefix' })
  const startInput = useWatch({ control, name: 'startNumber' })

  useEffect(() => {
    if (data && numbering) reset({ ...data, startNumber: numbering.nextNumber })
  }, [data, numbering, reset])

  const onSubmit = handleSubmit(async ({ startNumber, ...values }) => {
    // No repetir números: el mínimo es la emitida más alta + 1 (la base de datos también lo exige).
    if (numbering && startNumber < numbering.minNumber) {
      form.setError('startNumber', { type: 'custom', message: `Ya emitiste hasta la ${formatQuotationNumber(values.numberPrefix, numbering.minNumber - 1)}. Usa ${numbering.minNumber} o un número mayor.` }, { shouldFocus: true })
      return
    }
    try {
      const saved = await update.mutateAsync(values)
      const next = numbering && startNumber !== numbering.nextNumber ? await setStart.mutateAsync(startNumber) : numbering
      reset({ ...saved, startNumber: next?.nextNumber ?? startNumber })
      toast.success('¡Todo listo!', 'Tus próximas cotizaciones usarán esta configuración.')
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  })

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader back={{ to: '/configuracion', label: 'Configuración' }} title="Mis cotizaciones" description="Valores con los que empieza cada cotización nueva. Puedes cambiarlos en cada una." />
      {isLoading || loadingNumbering || !data || !numbering ? (
        <Skeleton className="h-[36rem] rounded-card" />
      ) : (
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6 rounded-card border border-line/70 bg-surface p-5 shadow-soft sm:p-8">
          <Controller
            control={control}
            name="defaultCurrency"
            render={({ field }) => (
              <Segmented label="Moneda predeterminada" value={field.value} onChange={field.onChange} options={[{ value: 'PEN', label: 'Soles (S/)' }, { value: 'USD', label: 'Dólares (US$)' }]} />
            )}
          />
          <Controller
            control={control}
            name="taxMode"
            render={({ field }) => (
              <Segmented
                label="Cómo manejas el IGV"
                value={field.value}
                onChange={field.onChange}
                options={[
                  { value: 'excluded', label: 'Sumar IGV' },
                  { value: 'included', label: 'Incluido' },
                  { value: 'none', label: 'Sin IGV' },
                ]}
              />
            )}
          />
          {taxMode !== 'none' && (
            <Controller
              control={control}
              name="taxRate"
              render={({ field }) => (
                <DecimalField label="Tasa de IGV" suffix="%" size="md" value={field.value} onChange={field.onChange} error={formState.errors.taxRate?.message} hint="La tasa general en Perú es 18%. Cámbiala solo si la normativa o tu caso lo requieren." />
              )}
            />
          )}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <TextField label="Prefijo de numeración" placeholder="COT-" error={formState.errors.numberPrefix?.message} hint="Letras antes del número." {...register('numberPrefix')} />
            <TextField
              label="Número inicial"
              inputMode="numeric"
              error={formState.errors.startNumber?.message}
              hint={
                numbering.minNumber > 1
                  ? `Tu próxima cotización será la ${formatQuotationNumber(prefix ?? '', Number(startInput) >= 1 ? Math.trunc(Number(startInput)) : numbering.nextNumber)}. Ya emitiste hasta la ${formatQuotationNumber(prefix ?? '', numbering.minNumber - 1)}: usa ${numbering.minNumber} o un número mayor.`
                  : `Tu primera cotización será la ${formatQuotationNumber(prefix ?? '', Number(startInput) >= 1 ? Math.trunc(Number(startInput)) : numbering.nextNumber)}. Útil si vienes de otro sistema.`
              }
              {...register('startNumber')}
            />
          </div>
          <TextField label="Vigencia (días)" inputMode="numeric" containerClassName="sm:max-w-[calc(50%-0.75rem)]" error={formState.errors.validityDays?.message} {...register('validityDays')} />
          <TextArea label="Forma de pago" optional rows={2} {...register('paymentMethod')} />
          <TextArea label="Condiciones comerciales" optional rows={4} {...register('defaultTerms')} />
          <TextArea label="Observaciones frecuentes" optional rows={2} {...register('defaultNotes')} />
          <div className="flex justify-end border-t border-line pt-6">
            <Button type="submit" loading={update.isPending} icon={<Check className="size-5" aria-hidden="true" />} className="w-full sm:w-auto sm:min-w-52">
              Guardar
            </Button>
          </div>
        </form>
      )}
      <LeaveGuard when={formState.isDirty && !formState.isSubmitting} />
    </div>
  )
}
