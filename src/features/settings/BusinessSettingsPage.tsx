import { zodResolver } from '@hookform/resolvers/zod'
import { Check, Mail, MapPin, Phone, Store } from 'lucide-react'
import { useEffect } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useNavigate, useSearchParams } from 'react-router'
import { DocumentNumberField } from '@/components/forms/DocumentNumberField'
import { TextArea, TextField } from '@/components/forms/Field'
import { ColorSwatches } from '@/components/forms/ColorSwatches'
import { LogoPicker } from '@/components/forms/LogoPicker'
import { LeaveGuard } from '@/components/feedback/LeaveGuard'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { toUserError } from '@/lib/errors'
import { markBusinessReviewed } from '@/services/api'
import { toast } from '@/stores/toasts'
import { returnLabel, safeReturn } from '@/utils/navigation'
import { useCompany, useUpdateCompany } from './hooks'
import { businessSchema, type BusinessValues } from './schemas'

export default function BusinessSettingsPage() {
  const [params] = useSearchParams()
  const returnTo = safeReturn(params.get('volver'))
  const navigate = useNavigate()
  const { data: company, isLoading } = useCompany()
  const update = useUpdateCompany()
  const form = useForm<BusinessValues>({ resolver: zodResolver(businessSchema) })
  const { register, control, handleSubmit, reset, formState } = form
  const ruc = useWatch({ control, name: 'ruc' }) ?? ''

  useEffect(() => {
    if (company) {
      const { tradeName, legalName, ruc, address, phone, email, bankInfo, logoDataUrl, brandColor } = company
      reset({ tradeName, legalName, ruc, address, phone, email, bankInfo, logoDataUrl, brandColor })
    }
  }, [company, reset])

  const onSubmit = handleSubmit(async (values) => {
    try {
      const saved = await update.mutateAsync(values)
      const { tradeName, legalName, ruc, address, phone, email, bankInfo, logoDataUrl, brandColor } = saved
      reset({ tradeName, legalName, ruc, address, phone, email, bankInfo, logoDataUrl, brandColor })
      markBusinessReviewed()
      toast.success('¡Todo listo!', 'Guardamos los datos de tu negocio.')
      if (returnTo) navigate(returnTo, { replace: true })
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  })

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader back={returnTo ? { to: returnTo, label: returnLabel(returnTo) } : { to: '/configuracion', label: 'Configuración' }} title="Mi negocio" description="Van en la cabecera de todas tus cotizaciones nuevas: los llenas una sola vez. Las ya emitidas no cambian." />
      {isLoading ? (
        <Skeleton className="h-[36rem] rounded-card" />
      ) : (
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6 rounded-card border border-line/70 bg-surface p-5 shadow-soft sm:p-8">
          <Controller control={control} name="logoDataUrl" render={({ field }) => <LogoPicker value={field.value ?? null} onChange={field.onChange} />} />
          <Controller control={control} name="brandColor" render={({ field }) => <ColorSwatches value={field.value} onChange={field.onChange} />} />
          <TextField label="Nombre comercial" leading={<Store className="size-5" aria-hidden="true" />} error={formState.errors.tradeName?.message} {...register('tradeName')} />
          <TextField label="Razón social" optional placeholder="Como figura en SUNAT" {...register('legalName')} />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <DocumentNumberField label="RUC" optional docType="ruc" value={ruc} error={formState.errors.ruc?.message} {...register('ruc')} />
            <TextField label="Teléfono" optional type="tel" inputMode="tel" leading={<Phone className="size-5" aria-hidden="true" />} error={formState.errors.phone?.message} {...register('phone')} />
          </div>
          <TextField label="Correo comercial" optional type="email" leading={<Mail className="size-5" aria-hidden="true" />} error={formState.errors.email?.message} {...register('email')} />
          <TextField label="Dirección" optional leading={<MapPin className="size-5" aria-hidden="true" />} {...register('address')} />
          <TextArea label="Datos bancarios" optional rows={3} placeholder="Banco, número de cuenta, CCI, Yape…" hint="Aparecen al final de la cotización para que tu cliente sepa cómo pagarte." {...register('bankInfo')} />
          <div className="flex justify-end border-t border-line pt-6">
            <Button type="submit" loading={update.isPending} icon={<Check className="size-5" aria-hidden="true" />} className="w-full sm:w-auto sm:min-w-52">
              {returnTo ? 'Guardar y volver' : 'Guardar'}
            </Button>
          </div>
        </form>
      )}
      <LeaveGuard when={formState.isDirty && !formState.isSubmitting} />
    </div>
  )
}
