import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, Building2, Check, IdCard, Info, LoaderCircle, Mail, MapPin, Pencil, Phone, TriangleAlert, User, UserPen } from 'lucide-react'
import { useEffect, useEffectEvent, useState, type FormEvent, type ReactNode } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { TextArea, TextField } from '@/components/forms/Field'
import { DocumentNumberField } from '@/components/forms/DocumentNumberField'
import { FormStepsFrame, FormStepsNav, type FormStep } from '@/components/forms/FormSteps'
import { useFormSteps } from '@/components/forms/useFormSteps'
import { Segmented } from '@/components/forms/Segmented'
import { LeaveGuard } from '@/components/feedback/LeaveGuard'
import { ErrorState } from '@/components/feedback/States'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Button } from '@/components/ui/Button'
import { Disclosure } from '@/components/ui/Disclosure'
import { Skeleton } from '@/components/ui/Skeleton'
import { useDraft } from '@/features/quotations/draftStore'
import { toUserError } from '@/lib/errors'
import { playSound } from '@/lib/sound'
import { DOCUMENT_LABEL, documentNumberError, documentTypeOf, isValidDni, isValidRuc, type DocumentType } from '@/lib/validation/peru'
import { toast } from '@/stores/toasts'
import { cn } from '@/utils/cn'
import { returnLabel, safeReturn } from '@/utils/navigation'
import { useClient, useCreateClient, useDocumentLookup, useUpdateClient, useWarmDocumentLookup } from './hooks'
import { clientDocumentType, clientSchema, emptyClient, type ClientFormValues } from './schema'

/** Crear un cliente es un asistente de 3 pasos; editarlo, una sola página. */
const STEPS: FormStep[] = [
  { label: 'Documento', title: '¿A quién vas a registrar?' },
  { label: 'Datos', title: 'Nombre y teléfono' },
  { label: 'Más datos', title: 'Datos adicionales (opcionales)' },
]

/** Paso donde está cada campo (para volver al que tenga un error). */
const FIELD_STEP: Partial<Record<keyof ClientFormValues, number>> = { kind: 0, documentType: 0, documentNumber: 0, name: 1, phone: 1 }

/** Número a consultar, o '' si aún no está completo y válido para ese documento. */
function lookupTarget(type: DocumentType, value: string): string {
  return type === 'ruc' ? (isValidRuc(value) ? value : '') : isValidDni(value) ? value : ''
}

const statusLine = 'mt-2 flex items-start gap-2 rounded-2xl px-4 py-3 text-[0.9375rem]'

/**
 * Avisos de la búsqueda automática (icono + texto, anunciados por lectores de pantalla).
 * Mientras busca y cuando encuentra no se muestra un recuadro: el giro dentro del campo
 * y el nombre cargado ya lo dicen; los lectores de pantalla reciben el texto oculto.
 */
function LookupStatus({ number, query }: { number: string; query: ReturnType<typeof useDocumentLookup> }) {
  const source = number.length === 8 ? 'RENIEC' : 'SUNAT'
  let content: ReactNode = null
  if (number && query.isPending) {
    content = <span className="sr-only">Buscando en {source}…</span>
  } else if (number && query.isError) {
    const err = toUserError(query.error)
    content = (
      <p className={cn(statusLine, 'bg-info-soft text-info-ink')}>
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          <strong className="font-bold">{err.title}.</strong> {err.message}
        </span>
      </p>
    )
  } else if (number && query.data && !query.data.found) {
    content = (
      <p className={cn(statusLine, 'bg-info-soft text-info-ink')}>
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        No encontramos este número en {source}. Revisa los dígitos o escribe los datos a mano.
      </p>
    )
  } else if (number && query.data?.found) {
    const data = query.data
    const warn = data.source === 'sunat' && ((data.status && data.status !== 'ACTIVO') || (data.condition && data.condition !== 'HABIDO'))
    content = (
      <>
        <span className="sr-only">{data.source === 'sunat' ? 'Datos de SUNAT cargados.' : 'Nombre de RENIEC cargado.'}</span>
        {warn && (
          <p className={cn(statusLine, 'bg-warning-soft text-warning-ink')}>
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            En SUNAT figura como {[data.status, data.condition].filter(Boolean).join(' y ')}.
          </p>
        )}
      </>
    )
  }
  return (
    <div role="status" aria-live="polite">
      {content}
    </div>
  )
}

export default function ClientFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const [params] = useSearchParams()
  const returnTo = safeReturn(params.get('volver'))
  const navigate = useNavigate()
  const { data: client, isLoading, isError, error, refetch } = useClient(id)
  const create = useCreateClient()
  const update = useUpdateClient(id ?? '')
  const [saved, setSaved] = useState(false)
  // Número que llega desde el buscador de la cotización (?documento=): se carga y se consulta solo.
  const [initialDocument] = useState(() => {
    const digits = (params.get('documento') ?? '').replace(/\D/g, '')
    return !isEdit && (isValidRuc(digits) || isValidDni(digits)) ? digits : ''
  })

  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: {
      ...emptyClient,
      // Persona = DNI; Empresa = RUC. Un RUC que llega del buscador se registra como empresa.
      kind: documentTypeOf(initialDocument) === 'ruc' ? 'company' : 'person',
      documentType: documentTypeOf(initialDocument),
      documentNumber: initialDocument,
    },
  })
  const { register, control, handleSubmit, reset, setValue, formState } = form
  const kind = useWatch({ control, name: 'kind' })
  const documentNumber = useWatch({ control, name: 'documentNumber' })
  const docType = clientDocumentType(kind, useWatch({ control, name: 'documentType' }))
  const docLabel = DOCUMENT_LABEL[docType]

  // Búsqueda en SUNAT/RENIEC: solo cuando la persona escribe un número válido
  // (al editar, el documento ya guardado no se vuelve a consultar).
  const lookup = useDocumentLookup()
  useWarmDocumentLookup()
  const [addressFilled, setAddressFilled] = useState(false)
  // Nombre traído de SUNAT/RENIEC: queda de solo lectura mientras el documento no cambie.
  const [official, setOfficial] = useState<{ number: string; source: 'SUNAT' | 'RENIEC' } | null>(null)
  const nameLocked = official !== null && official.number === documentNumber
  // El estado de la búsqueda solo se muestra mientras el campo tenga ese mismo número.
  const lookupNumber = lookup.variables === documentNumber ? documentNumber : ''
  const searching = lookup.isPending && lookupNumber !== ''
  const found = Boolean(lookup.data?.found && lookupNumber)

  /** Consulta SUNAT/RENIEC cuando el número está completo y es válido para su documento. */
  const maybeLookup = (type: DocumentType, value: string) => {
    const target = lookupTarget(type, value)
    if (target && target === lookup.variables) return
    lookup.request(target, (data) => {
      setValue('name', data.name, { shouldDirty: true, shouldValidate: true })
      setOfficial({ number: data.documentNumber, source: data.source === 'sunat' ? 'SUNAT' : 'RENIEC' })
      if (data.source === 'sunat' && data.address) {
        setValue('address', data.address, { shouldDirty: true })
        setAddressFilled(true)
      }
    })
  }

  /** Olvida el número escrito y la búsqueda en curso (al cambiar de documento o de tipo de cliente). */
  const clearDocument = () => {
    setValue('documentNumber', '', { shouldDirty: true })
    form.clearErrors('documentNumber')
    lookup.request('', () => undefined) // cancela una búsqueda en espera
    lookup.reset()
    setOfficial(null)
  }

  /**
   * Al cambiar a mano entre Persona y Empresa se empieza de cero: los datos de uno
   * no sirven para el otro. (El cambio automático por un RUC 20 conserva el número.)
   */
  const clearForKind = (next: ClientFormValues['kind']) => {
    clearDocument()
    for (const key of ['name', 'phone', 'email', 'address', 'contactName', 'notes'] as const) {
      setValue(key, '', { shouldDirty: true })
    }
    // Una empresa siempre usa RUC; una persona empieza por el DNI.
    setValue('documentType', next === 'company' ? 'ruc' : 'dni')
    form.clearErrors()
    setAddressFilled(false)
  }

  const prefillDocument = useEffectEvent(() => maybeLookup(documentTypeOf(initialDocument), initialDocument))
  useEffect(() => {
    if (initialDocument) prefillDocument()
  }, [initialDocument])

  useEffect(() => {
    if (client) {
      const { kind, name, documentNumber, phone, email, address, contactName, notes } = client
      // Una persona usa DNI; las registradas antes con RUC lo conservan.
      reset({ kind, documentType: kind === 'company' ? 'ruc' : documentTypeOf(documentNumber), name, documentNumber, phone, email, address, contactName, notes })
    }
  }, [client, reset])

  const steps = useFormSteps(STEPS.length)
  const wizard = !isEdit

  /** Valida el paso actual antes de avanzar. */
  const next = async () => {
    if (steps.step === 0) {
      const message = documentNumberError(docType, documentNumber.trim())
      if (message) {
        form.setError('documentNumber', { type: 'custom', message })
        form.setFocus('documentNumber')
        playSound('error')
        return
      }
      form.clearErrors('documentNumber')
    }
    if (steps.step === 1 && !(await form.trigger(['name', 'phone'], { shouldFocus: true }))) return playSound('error')
    steps.goTo(steps.step + 1)
  }

  /** "No tengo su DNI/RUC": se descarta lo escrito en el documento y se pasa al nombre. */
  const skipDocument = () => {
    if (documentNumber) clearDocument()
    else form.clearErrors('documentNumber')
    steps.goTo(1)
  }

  const save = handleSubmit(async (values) => {
    try {
      const result = isEdit ? await update.mutateAsync(values) : await create.mutateAsync(values)
      setSaved(true)
      toast.success(isEdit ? '¡Cambios guardados!' : '¡Cliente agregado!', result.name)
      if (returnTo) {
        if (returnTo.startsWith('/cotizaciones')) useDraft.getState().setClient(result.id)
        navigate(returnTo, { replace: true })
      } else {
        navigate(`/clientes/${result.id}`, { replace: true })
      }
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  }, (errors) => {
    playSound('error')
    // En el asistente, vuelve al paso del primer campo con error.
    if (!wizard) return
    const errorSteps = Object.keys(errors).map((k) => FIELD_STEP[k as keyof ClientFormValues] ?? STEPS.length - 1)
    steps.goTo(Math.min(...errorSteps))
  })

  const onSubmit = (e: FormEvent) => {
    if (wizard && !steps.isLast) {
      e.preventDefault()
      void next()
      return
    }
    void save(e)
  }

  if (isEdit && isError) return <ErrorState error={error} onRetry={() => void refetch()} />

  const back = returnTo
    ? { to: returnTo, label: returnLabel(returnTo) }
    : isEdit
      ? { to: `/clientes/${id}`, label: 'Volver al cliente' }
      : { to: '/clientes', label: 'Mis clientes' }

  const hasExtra = Boolean(client && (client.email || client.address || client.contactName || client.notes))

  // ── Campos (se muestran por pasos al crear y todos juntos al editar) ──
  const kindField = (
    <Controller
      control={control}
      name="kind"
      render={({ field }) => (
        <Segmented
          label="Tipo de cliente"
          size="lg"
          value={field.value}
          onChange={(next) => {
            if (next !== field.value) clearForKind(next)
            field.onChange(next)
          }}
          options={[
            { value: 'person', label: 'Persona', icon: <User className="size-5" aria-hidden="true" /> },
            { value: 'company', label: 'Empresa', icon: <Building2 className="size-5" aria-hidden="true" /> },
          ]}
        />
      )}
    />
  )

  const documentField = (
    <div>
      <DocumentNumberField
        label={docLabel}
        optional
        docType={docType}
        value={documentNumber}
        autoFocus={!isEdit}
        trailing={searching ? <LoaderCircle className="mr-2 size-5 animate-spin text-primary" aria-hidden="true" /> : undefined}
        hint={lookupNumber ? undefined : `Escríbelo y cargamos ${docType === 'ruc' ? 'sus datos de SUNAT' : 'su nombre de RENIEC'} automáticamente.`}
        error={formState.errors.documentNumber?.message}
        {...register('documentNumber', {
          onChange: (e: { target: HTMLInputElement }) => {
            // El aviso de "Continuar" se quita en cuanto el número queda bien.
            if (formState.errors.documentNumber && !documentNumberError(docType, e.target.value)) form.clearErrors('documentNumber')
            maybeLookup(docType, e.target.value)
          },
        })}
      />
      <LookupStatus number={lookupNumber} query={lookup} />
      {wizard && lookup.data?.found && lookupNumber && (
        <p className="mt-2 flex items-start gap-2 rounded-2xl bg-success-soft px-4 py-3 text-[0.9375rem] text-success-ink">
          <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-bold">{lookup.data.name}</strong>
          </span>
        </p>
      )}
    </div>
  )

  // Sin documento: un camino visible para registrar solo el nombre (no hay que adivinar que el campo es opcional).
  const skipDocumentCard = (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-3 text-sm font-semibold text-ink-2" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />o<span className="h-px flex-1 bg-line" />
      </p>
      <button
        type="button"
        onClick={skipDocument}
        className="group flex min-h-14 w-full items-center gap-4 rounded-2xl border-2 border-dashed border-line bg-surface px-4 py-3.5 text-left transition-colors hover:border-primary hover:bg-primary-soft focus-visible:border-primary"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <UserPen className="size-6" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-ink">No tengo su {docLabel}</span>
          <span className="block text-[0.9375rem] text-ink-2">Continúa solo con el nombre. Puedes agregarlo después.</span>
        </span>
        <ArrowRight className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </button>
    </div>
  )

  // En el paso del nombre, recuerda que se registra sin documento y cómo agregarlo.
  const noDocumentNote = (
    <div className="flex gap-3 rounded-2xl bg-surface-2 px-4 pt-3 pb-1.5 text-[0.9375rem] text-ink-2">
      <IdCard className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p>Sin {docLabel}: escribe el nombre como quieres que aparezca en la cotización.</p>
        <button type="button" onClick={() => steps.goTo(0)} className="-ml-2 min-h-11 rounded-xl px-2 font-semibold text-primary hover:bg-primary-soft">
          Agregar {docLabel}
        </button>
      </div>
    </div>
  )

  const nameField = (
    <TextField
      label={kind === 'company' ? 'Razón social o nombre de la empresa' : 'Nombre completo'}
      placeholder={searching ? 'Buscando…' : kind === 'company' ? 'Ej.: Constructora Los Andes S.A.C.' : 'Ej.: María Quispe Huamán'}
      autoComplete={kind === 'company' ? 'organization' : 'name'}
      readOnly={nameLocked}
      className={nameLocked ? 'bg-surface-2 font-semibold' : undefined}
      hint={nameLocked ? `Dato de ${official.source}.` : undefined}
      trailing={
        nameLocked ? (
          <button
            type="button"
            onClick={() => {
              setOfficial(null)
              form.setFocus('name')
            }}
            className="flex size-11 items-center justify-center rounded-xl text-primary hover:bg-primary-soft"
            aria-label={kind === 'company' ? 'Editar razón social' : 'Editar nombre'}
            title="Editar"
          >
            <Pencil className="size-5" aria-hidden="true" />
          </button>
        ) : undefined
      }
      error={formState.errors.name?.message}
      {...register('name')}
    />
  )

  const phoneField = (
    <TextField
      label="Celular o teléfono"
      optional
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      placeholder="987 654 321"
      leading={<Phone className="size-5" aria-hidden="true" />}
      error={formState.errors.phone?.message}
      {...register('phone')}
    />
  )

  const extraFields = (
    <>
      <TextField label="Correo electrónico" optional type="email" inputMode="email" leading={<Mail className="size-5" aria-hidden="true" />} error={formState.errors.email?.message} {...register('email')} />
      <TextField label="Dirección" optional leading={<MapPin className="size-5" aria-hidden="true" />} {...register('address')} />
      {kind === 'company' && <TextField label="Persona de contacto" optional placeholder="Ej.: Ing. Jorge Salazar" {...register('contactName')} />}
      <TextArea label="Notas internas" optional hint="Solo tú las ves. No aparecen en la cotización." {...register('notes')} />
    </>
  )

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        back={back}
        title={isEdit ? 'Editar cliente' : 'Agregar cliente'}
        description={isEdit ? undefined : 'Te guiamos en 3 pasos. Solo el nombre es obligatorio.'}
      />
      {isEdit && isLoading ? (
        <Skeleton className="h-96 rounded-card" />
      ) : (
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6 rounded-card border border-line/70 bg-surface p-5 shadow-soft sm:p-8">
          {wizard ? (
            <>
              <FormStepsFrame steps={STEPS} step={steps.step} dir={steps.dir} onBack={steps.goTo}>
                {steps.step === 0 && (
                  <>
                    {kindField}
                    {documentField}
                    {!found && skipDocumentCard}
                  </>
                )}
                {steps.step === 1 && (
                  <>
                    {!documentNumber.trim() && noDocumentNote}
                    {nameField}
                    {phoneField}
                  </>
                )}
                {steps.step === 2 && extraFields}
              </FormStepsFrame>
              <FormStepsNav
                step={steps.step}
                isLast={steps.isLast}
                onBack={() => steps.goTo(steps.step - 1)}
                onCancel={() => navigate(back.to)}
                submitLabel={returnTo ? 'Guardar y volver' : 'Guardar cliente'}
                submitIcon={<Check className="size-5" aria-hidden="true" />}
                loading={create.isPending}
              />
            </>
          ) : (
            <>
              {kindField}
              {documentField}
              {nameField}
              {phoneField}
              <Disclosure key={addressFilled ? 'with-address' : 'default'} label="Más datos" description="Correo, dirección, contacto y notas" defaultOpen={hasExtra || addressFilled}>
                {extraFields}
              </Disclosure>
              <div className="flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:justify-end">
                <Button variant="ghost" onClick={() => navigate(back.to)}>
                  Cancelar
                </Button>
                <Button type="submit" loading={update.isPending} icon={<Check className="size-5" aria-hidden="true" />} className="sm:min-w-52">
                  Guardar cambios
                </Button>
              </div>
            </>
          )}
        </form>
      )}
      <LeaveGuard when={formState.isDirty && !saved && !formState.isSubmitting} />
    </div>
  )
}
