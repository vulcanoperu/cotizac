import { AnimatePresence, m } from 'motion/react'
import { ArrowLeft, ArrowRight, FileCheck2, Pencil, Save, X } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { DocumentArt, PeopleArt } from '@/components/illustrations/Illustrations'
import { stepVariants } from '@/components/motion/tokens'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Button } from '@/components/ui/Button'
import { Disclosure } from '@/components/ui/Disclosure'
import { ProgressSteps } from '@/components/ui/ProgressSteps'
import { Skeleton } from '@/components/ui/Skeleton'
import { useClient } from '@/features/clients/hooks'
import { useCompany } from '@/features/settings/hooks'
import { playSound } from '@/lib/sound'
import { ClientPicker } from '../components/ClientPicker'
import { ManualClientForm } from '../components/ManualClientForm'
import { ItemsSection } from '../components/ItemsSection'
import { MetaFields } from '../components/MetaFields'
import { MobileTotalBar } from '../components/MobileTotalBar'
import { QuotationDocument } from '../components/QuotationDocument'
import { TaxCurrencyFields } from '../components/TaxCurrencyFields'
import { TotalsSummary } from '../components/TotalsSummary'
import { modelFromDraft } from '../documentModel'
import { hasClient, useDraft, useDraftTotals } from '../draftStore'
import { manualClientErrors } from '../manualClient'
import { useDraftActions } from '../useDraftActions'
import { usePrefetchWizardLists } from '../hooks'
import { useEnsureDraft } from '../useEnsureDraft'

const STEPS = [
  { slug: 'cliente', label: 'Cliente', title: '¿Para quién vamos a cotizar?' },
  { slug: 'productos', label: 'Productos', title: '¿Qué deseas cotizar?' },
  { slug: 'revisar', label: 'Revisar', title: 'Revisemos tu cotización' },
] as const

export default function WizardPage() {
  const { step: slug } = useParams()
  const index = STEPS.findIndex((s) => s.slug === slug)
  const navigate = useNavigate()
  const draft = useEnsureDraft()
  usePrefetchWizardLists()
  const store = useDraft()
  const totals = useDraftTotals(draft)
  const actions = useDraftActions()
  const { data: company } = useCompany()
  const { data: client } = useClient(draft?.clientId ?? undefined)
  // Dirección de la transición (avanzar → / retroceder ←) como estado derivado
  const [nav, setNav] = useState({ index, dir: 1 })
  if (nav.index !== index) setNav({ index, dir: index > nav.index ? 1 : -1 })
  const dir = index > nav.index ? 1 : index < nav.index ? -1 : nav.dir

  if (index === -1) return <Navigate to="/cotizaciones/nueva/cliente" replace />
  // Proteger pasos: no se puede revisar sin cliente
  if (draft && index > 0 && !hasClient(draft)) return <Navigate to="/cotizaciones/nueva/cliente" replace />

  const goTo = (i: number) => {
    navigate(`/cotizaciones/nueva/${STEPS[i]!.slug}`)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const next = () => {
    if (index === 0 && !hasClient(draft)) {
      actions.setShowErrors(true)
      playSound('error')
      return
    }
    if (index === 1 && actions.hasBlocking) {
      actions.setShowErrors(true)
      playSound('error')
      return
    }
    actions.setShowErrors(false)
    goTo(index + 1)
  }

  const step = STEPS[index]!
  const showErr = actions.showErrors
  const manual = draft?.manualClient
  const clientName = manual ? manual.name.trim() : client?.name
  const itemsCount = draft?.lines.length ?? 0

  return (
    <div>
      <PageHeader
        back={{ to: '/cotizaciones', label: 'Mis cotizaciones' }}
        title={actions.editingNumber ? `Editar cotización ${actions.editingNumber}` : draft?.quotationId ? 'Editar borrador' : manual ? 'Cotización en blanco' : 'Nueva cotización'}
        description="Tu avance se guarda solo en este dispositivo mientras trabajas."
      />

      <div className="mb-8">
        <ProgressSteps steps={STEPS.map((s) => s.label)} current={index} onStepClick={goTo} />
      </div>

      {!draft ? (
        <Skeleton className="h-80 rounded-card" />
      ) : (
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <m.div key={step.slug} custom={dir} variants={stepVariants} initial="enter" animate="center" exit="exit">
            <h2 className="mb-6 text-[1.75rem] leading-tight font-extrabold tracking-tight text-ink sm:text-[2rem]">{step.title}</h2>

            {step.slug === 'cliente' && (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
                <div>
                  {manual ? (
                    <ManualClientForm value={manual} errors={showErr ? manualClientErrors(manual) : {}} onChange={store.setManualClient} onPickSaved={store.pickSavedClient} />
                  ) : (
                    <ClientPicker
                      selectedId={draft.clientId}
                      returnTo="/cotizaciones/nueva/productos"
                      onSelect={(id) => {
                        store.setClient(id)
                        actions.setShowErrors(false)
                      }}
                    />
                  )}
                  {showErr && !manual && !draft.clientId && (
                    <p role="alert" className="mt-3 font-semibold text-danger">
                      Elige un cliente para continuar.
                    </p>
                  )}
                </div>
                <aside className="hidden flex-col items-center text-center lg:flex">
                  <PeopleArt className="w-48" />
                  <p className="mt-2 text-ink-2">{manual ? 'Escribe los datos solo para esta cotización. No se guardarán en tu lista de clientes.' : 'Elige un cliente de tu lista o registra uno nuevo. Volverás aquí sin perder nada.'}</p>
                </aside>
              </div>
            )}

            {step.slug === 'productos' && (
              <div className="grid grid-cols-1 gap-6 pb-24 md:pb-0 lg:grid-cols-[minmax(0,1fr)_24rem]">
                <ItemsSection draft={draft} results={totals.lines} lineErrors={showErr ? actions.issues.lines : {}} itemsError={showErr ? actions.issues.items : undefined} />
                <aside className="flex flex-col gap-4 lg:sticky lg:top-28 lg:self-start">
                  <div className="rounded-card border border-line/70 bg-surface p-5 shadow-soft">
                    <TaxCurrencyFields
                      currency={draft.currency}
                      taxMode={draft.taxMode}
                      taxRate={draft.taxRate}
                      onCurrency={store.setCurrency}
                      onTaxMode={store.setTaxMode}
                      onTaxRate={store.setTaxRate}
                    />
                  </div>
                  <div className="hidden rounded-card border border-line/70 bg-surface p-5 shadow-soft md:block">
                    <TotalsSummary totals={totals} currency={draft.currency} taxMode={draft.taxMode} taxRate={draft.taxRate} large />
                    <Button block className="mt-5" onClick={next} iconRight={<ArrowRight className="size-5" aria-hidden="true" />}>
                      Revisar cotización
                    </Button>
                  </div>
                </aside>
                <MobileTotalBar
                  total={totals.total}
                  currency={draft.currency}
                  itemsCount={itemsCount}
                  action={
                    <Button size="md" onClick={next} iconRight={<ArrowRight className="size-5" aria-hidden="true" />}>
                      Revisar
                    </Button>
                  }
                />
              </div>
            )}

            {step.slug === 'revisar' && company && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
                <div className="order-2 lg:order-1">
                  <div className="mb-3 flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={() => goTo(0)} icon={<Pencil className="size-4 text-primary" aria-hidden="true" />}>
                      Cambiar cliente
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => goTo(1)} icon={<Pencil className="size-4 text-primary" aria-hidden="true" />}>
                      Editar productos
                    </Button>
                  </div>
                  <QuotationDocument model={modelFromDraft(draft, company, client)} />
                </div>
                <aside className="order-1 flex flex-col gap-4 lg:sticky lg:top-28 lg:order-2 lg:self-start">
                  <div className="rounded-card border border-line/70 bg-surface p-5 shadow-soft">
                    <div className="mb-4 flex items-center gap-3">
                      <DocumentArt className="w-14" animated={false} />
                      <div>
                        <p className="font-semibold text-ink-2">Para {clientName ?? '…'}</p>
                        <p className="text-sm text-ink-2">
                          {itemsCount} {itemsCount === 1 ? 'ítem' : 'ítems'}
                        </p>
                      </div>
                    </div>
                    <TotalsSummary totals={totals} currency={draft.currency} taxMode={draft.taxMode} taxRate={draft.taxRate} large />
                    {actions.editingNumber ? (
                      <>
                        <div className="mt-5 flex flex-col gap-2.5">
                          <Button block loading={actions.updating} onClick={() => void actions.saveChanges()} icon={<Save className="size-5" aria-hidden="true" />}>
                            Guardar cambios
                          </Button>
                          <Button variant="secondary" block onClick={actions.cancelEdit} icon={<X className="size-5 text-primary" aria-hidden="true" />}>
                            Cancelar edición
                          </Button>
                        </div>
                        <p className="mt-3 text-center text-sm text-ink-2">
                          Conserva el número {actions.editingNumber}. Al guardar vuelve a “Emitida” para que la envíes de nuevo.
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="mt-5 flex flex-col gap-2.5">
                          <Button block loading={actions.issuing} onClick={() => void actions.emit()} icon={<FileCheck2 className="size-5" aria-hidden="true" />}>
                            Emitir cotización
                          </Button>
                          <Button variant="secondary" block loading={actions.saving} onClick={() => void actions.saveDraft()} icon={<Save className="size-5 text-primary" aria-hidden="true" />}>
                            Guardar borrador
                          </Button>
                        </div>
                        <p className="mt-3 text-center text-sm text-ink-2">Al emitirla recibirá su número correlativo.</p>
                      </>
                    )}
                  </div>
                  <Disclosure label="Fechas y condiciones" description="Vigencia, forma de pago y observaciones">
                    <MetaFields draft={draft} onMeta={store.setMeta} onGlobalDiscount={store.setGlobalDiscount} />
                  </Disclosure>
                </aside>
              </div>
            )}

            {step.slug !== 'productos' && (
              <div className="mt-10 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:justify-between">
                {index > 0 ? (
                  <Button variant="ghost" onClick={() => goTo(index - 1)} icon={<ArrowLeft className="size-5" aria-hidden="true" />}>
                    Atrás
                  </Button>
                ) : (
                  <span />
                )}
                {index < STEPS.length - 1 && (
                  <Button onClick={next} iconRight={<ArrowRight className="size-5" aria-hidden="true" />} className="sm:min-w-56">
                    Continuar
                  </Button>
                )}
              </div>
            )}
            {step.slug === 'productos' && (
              <div className="mt-8 hidden md:block">
                <Button variant="ghost" onClick={() => goTo(0)} icon={<ArrowLeft className="size-5" aria-hidden="true" />}>
                  Atrás
                </Button>
              </div>
            )}
          </m.div>
        </AnimatePresence>
      )}
    </div>
  )
}
