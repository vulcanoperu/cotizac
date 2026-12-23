import { zodResolver } from '@hookform/resolvers/zod'
import { AnimatePresence } from 'motion/react'
import { Archive, ArchiveRestore, Check, FolderTree, Info, Package, Trash2, Wrench } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { DecimalField } from '@/components/forms/DecimalField'
import { SelectField, TextArea, TextField } from '@/components/forms/Field'
import { FormStepsFrame, FormStepsNav, type FormStep } from '@/components/forms/FormSteps'
import { useFormSteps } from '@/components/forms/useFormSteps'
import { Segmented } from '@/components/forms/Segmented'
import { ConfirmDeletePanel } from '@/components/feedback/ConfirmDeletePanel'
import { LeaveGuard } from '@/components/feedback/LeaveGuard'
import { ErrorState } from '@/components/feedback/States'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Button } from '@/components/ui/Button'
import { Disclosure } from '@/components/ui/Disclosure'
import { Skeleton } from '@/components/ui/Skeleton'
import { CURRENCY_SYMBOL } from '@/lib/currency/format'
import { toUserError } from '@/lib/errors'
import { playSound } from '@/lib/sound'
import { toast } from '@/stores/toasts'
import { returnLabel, safeReturn } from '@/utils/navigation'
import { CategorySelect } from './CategorySelect'
import { useArchiveProduct, useCreateProduct, useDeleteProduct, useProduct, useProductCategories, useProductInUse, useUnits, useUpdateProduct } from './hooks'
import { BASE_UNITS, emptyProduct, productSchema, type ProductFormValues } from './schema'

const OTHER = '__otra__'

/** Crear un producto es un asistente de 3 pasos; editarlo, una sola página. */
const STEPS: FormStep[] = [
  { label: 'Producto', title: '¿Qué vas a vender?' },
  { label: 'Precio', title: '¿Cuánto cuesta?' },
  { label: 'Detalles', title: 'Detalles (opcionales)' },
]

/** Paso donde está cada campo (para volver al que tenga un error). */
const FIELD_STEP: Partial<Record<keyof ProductFormValues, number>> = { kind: 0, name: 0, categoryId: 0, unitPrice: 1, unit: 1, currency: 1 }

export default function ProductFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const [params] = useSearchParams()
  const returnTo = safeReturn(params.get('volver'))
  const navigate = useNavigate()
  const { data: product, isLoading, isError, error, refetch } = useProduct(id)
  const { data: usedUnits } = useUnits()
  const { data: categories } = useProductCategories()
  const create = useCreateProduct()
  const update = useUpdateProduct(id ?? '')
  const archive = useArchiveProduct()
  const remove = useDeleteProduct()
  // Solo se elimina si nunca se usó en una cotización; si no, se archiva.
  const { data: inUse } = useProductInUse(id)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saved, setSaved] = useState(false)
  const [customUnit, setCustomUnit] = useState(false)

  const form = useForm<ProductFormValues>({ resolver: zodResolver(productSchema), defaultValues: emptyProduct })
  const { register, control, handleSubmit, reset, setValue, formState } = form
  const currency = useWatch({ control, name: 'currency' })
  const unit = useWatch({ control, name: 'unit' })

  const unitOptions = useMemo(() => [...new Set([...BASE_UNITS, ...(usedUnits ?? [])])], [usedUnits])

  useEffect(() => {
    if (product) {
      const { kind, name, code, description, unit, unitPrice, currency, categoryId } = product
      reset({ kind, name, code, description, unit, unitPrice, currency, categoryId: categoryId ?? '' })
    }
  }, [product, reset])

  const back = returnTo ? { to: returnTo, label: returnLabel(returnTo) } : { to: '/productos', label: 'Mis productos' }

  const steps = useFormSteps(STEPS.length)
  const wizard = !isEdit

  /** Valida el paso actual antes de avanzar. */
  const next = async () => {
    const fields: (keyof ProductFormValues)[] = steps.step === 0 ? ['name'] : ['unitPrice', 'unit']
    if (!(await form.trigger(fields, { shouldFocus: true }))) return playSound('error')
    steps.goTo(steps.step + 1)
  }

  const save = handleSubmit(async (values) => {
    try {
      const result = isEdit ? await update.mutateAsync(values) : await create.mutateAsync(values)
      setSaved(true)
      toast.success(isEdit ? '¡Cambios guardados!' : '¡Producto agregado!', result.name)
      navigate(back.to, { replace: true })
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  }, (errors) => {
    playSound('error')
    // En el asistente, vuelve al paso del primer campo con error.
    if (!wizard) return
    const errorSteps = Object.keys(errors).map((k) => FIELD_STEP[k as keyof ProductFormValues] ?? STEPS.length - 1)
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

  const toggleArchive = async () => {
    if (!product) return
    try {
      await archive.mutateAsync({ id: product.id, archived: !product.archived })
      toast.success(product.archived ? 'Producto restaurado' : 'Producto archivado', product.archived ? 'Vuelve a aparecer en tu catálogo.' : 'Ya no aparecerá al cotizar. Tus cotizaciones no cambian.', { sound: null })
      setSaved(true)
      navigate('/productos')
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  }

  const onDelete = async () => {
    if (!product) return
    try {
      await remove.mutateAsync(product.id)
      toast.success('Producto eliminado', product.name, { sound: null })
      setSaved(true)
      navigate('/productos', { replace: true })
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
      setConfirmDelete(false)
    }
  }

  if (isEdit && isError && !remove.isSuccess) return <ErrorState error={error} onRetry={() => void refetch()} />

  // ── Campos (se muestran por pasos al crear y todos juntos al editar) ──
  const kindField = (
    <Controller
      control={control}
      name="kind"
      render={({ field }) => (
        <Segmented
          label="¿Qué es?"
          size="lg"
          value={field.value}
          onChange={(v) => {
            field.onChange(v)
            if (v === 'service' && unit === 'Unidad') setValue('unit', 'Servicio', { shouldDirty: true })
            if (v === 'product' && unit === 'Servicio') setValue('unit', 'Unidad', { shouldDirty: true })
          }}
          options={[
            { value: 'product', label: 'Producto', icon: <Package className="size-5" aria-hidden="true" /> },
            { value: 'service', label: 'Servicio', icon: <Wrench className="size-5" aria-hidden="true" /> },
          ]}
        />
      )}
    />
  )

  const nameField = (
    <TextField label="Nombre" placeholder="Ej.: Tarjetas de presentación" autoFocus={!isEdit} error={formState.errors.name?.message} {...register('name')} />
  )

  const priceUnitFields = (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
      <Controller
        control={control}
        name="unitPrice"
        render={({ field }) => (
          <DecimalField
            label="Precio"
            prefix={CURRENCY_SYMBOL[currency]}
            maxDecimals={4}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={formState.errors.unitPrice?.message}
          />
        )}
      />
      {customUnit || !unitOptions.includes(unit) ? (
        <TextField
          label="Unidad"
          placeholder="Ej.: m², millar, ciento"
          error={formState.errors.unit?.message}
          {...register('unit')}
          trailing={
            <button type="button" className="h-11 rounded-xl px-3 text-[0.9375rem] font-semibold text-primary hover:bg-primary-softer" onClick={() => { setCustomUnit(false); setValue('unit', 'Unidad', { shouldDirty: true }) }}>
              Lista
            </button>
          }
        />
      ) : (
        <SelectField
          label="Se vende por"
          value={unit}
          onChange={(e) => {
            if (e.target.value === OTHER) {
              setCustomUnit(true)
              setValue('unit', '', { shouldDirty: true })
            } else setValue('unit', e.target.value, { shouldDirty: true })
          }}
        >
          {unitOptions.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
          <option value={OTHER}>Otra unidad…</option>
        </SelectField>
      )}
    </div>
  )

  const currencyField = (
    <Controller
      control={control}
      name="currency"
      render={({ field }) => (
        <Segmented
          label="Moneda del precio"
          value={field.value}
          onChange={field.onChange}
          options={[
            { value: 'PEN', label: 'Soles (S/)' },
            { value: 'USD', label: 'Dólares (US$)' },
          ]}
        />
      )}
    />
  )

  const categoryField = (
    <div>
      <Controller
        control={control}
        name="categoryId"
        render={({ field }) => (
          <CategorySelect
            label="Categoría"
            optional
            tree={categories ?? []}
            value={field.value}
            onChange={field.onChange}
            emptyLabel={categories?.length ? 'Sin categoría' : 'Aún no tienes categorías'}
          />
        )}
      />
      <Link to="/productos/categorias" className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-xl px-1 font-semibold text-primary hover:underline">
        <FolderTree className="size-4" aria-hidden="true" />
        {categories?.length ? 'Administrar categorías' : 'Crear categorías'}
      </Link>
    </div>
  )

  const detailFields = (
    <>
      <TextField label="Código" optional placeholder="Ej.: IMP-001" {...register('code')} />
      <TextArea label="Descripción" optional hint="Aparece debajo del nombre en la cotización." {...register('description')} />
    </>
  )

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader back={back} title={isEdit ? 'Editar producto' : 'Agregar producto'} description={isEdit ? undefined : 'Te guiamos en 3 pasos. Nombre y precio son suficientes para empezar.'} />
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
                    {nameField}
                    {categoryField}
                  </>
                )}
                {steps.step === 1 && (
                  <>
                    {priceUnitFields}
                    {currencyField}
                  </>
                )}
                {steps.step === 2 && detailFields}
              </FormStepsFrame>
              <FormStepsNav
                step={steps.step}
                isLast={steps.isLast}
                onBack={() => steps.goTo(steps.step - 1)}
                onCancel={() => navigate(back.to)}
                submitLabel="Guardar producto"
                submitIcon={<Check className="size-5" aria-hidden="true" />}
                loading={create.isPending}
              />
            </>
          ) : (
            <>
              {kindField}
              {nameField}
              {priceUnitFields}
              {currencyField}
              {categoryField}
              <p className="flex items-start gap-2 rounded-2xl bg-info-soft p-4 text-[0.9375rem] text-ink">
                <Info className="mt-0.5 size-5 shrink-0 text-info" aria-hidden="true" />
                Si cambias el precio, tus cotizaciones anteriores conservan el precio con el que se hicieron.
              </p>
              <Disclosure label="Más opciones" description="Código y descripción" defaultOpen={Boolean(product && (product.code || product.description))}>
                {detailFields}
              </Disclosure>
              {/* El pie del formulario solo guarda o cancela; archivar y eliminar van aparte, debajo. */}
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
      {isEdit && product && (
        <section aria-labelledby="product-retire-title" className="mt-6 rounded-card border border-line/70 bg-surface p-5 shadow-soft sm:p-8">
          <h2 id="product-retire-title" className="text-lg font-bold text-ink">
            {product.archived ? 'Este producto está archivado' : '¿Ya no lo vendes?'}
          </h2>
          <p className="mt-1 text-[0.9375rem] text-ink-2">
            {product.archived
              ? 'No aparece al cotizar. Restáuralo para volver a usarlo.'
              : inUse
                ? 'Archívalo: deja de aparecer al cotizar y tus cotizaciones no cambian. No se puede eliminar porque ya está en tus cotizaciones.'
                : 'Archívalo para ocultarlo (lo puedes restaurar) o elimínalo: nunca lo usaste en una cotización.'}
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Button
              variant="secondary"
              size="md"
              loading={archive.isPending}
              data-sound={product.archived ? 'restore' : 'archive'}
              onClick={() => void toggleArchive()}
              icon={product.archived ? <ArchiveRestore className="size-5 text-primary" aria-hidden="true" /> : <Archive className="size-5 text-primary" aria-hidden="true" />}
            >
              {product.archived ? 'Restaurar' : 'Archivar'}
            </Button>
            {inUse === false && !confirmDelete && (
              <Button variant="danger" size="md" onClick={() => setConfirmDelete(true)} icon={<Trash2 className="size-5" aria-hidden="true" />}>
                Eliminar
              </Button>
            )}
          </div>
          <AnimatePresence initial={false}>
            {confirmDelete && (
              <div key="confirm" className="mt-4">
                <ConfirmDeletePanel
                  name={`“${product.name}”`}
                  details={['Nunca lo usaste en una cotización, así que ninguna cambia.', 'No se puede deshacer.']}
                  loading={remove.isPending}
                  onConfirm={() => void onDelete()}
                  onCancel={() => setConfirmDelete(false)}
                />
              </div>
            )}
          </AnimatePresence>
        </section>
      )}
      <LeaveGuard when={formState.isDirty && !saved && !formState.isSubmitting} />
    </div>
  )
}
