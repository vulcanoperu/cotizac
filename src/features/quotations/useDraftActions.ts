import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toUserError } from '@/lib/errors'
import { toast } from '@/stores/toasts'
import { draftIssues, hasClient, useDraft } from './draftStore'
import { useIssueQuotation, useSaveDraft, useUpdateIssued } from './hooks'

/**
 * Guardar borrador / emitir / guardar cambios de una emitida. La confirmación de
 * éxito solo se muestra DESPUÉS de que la operación se guardó correctamente.
 */
export function useDraftActions() {
  const navigate = useNavigate()
  const save = useSaveDraft()
  const issue = useIssueQuotation()
  const update = useUpdateIssued()
  const [showErrors, setShowErrors] = useState(false)
  const draft = useDraft((s) => s.draft)
  const issues = draftIssues(draft)
  const hasBlocking = Boolean(issues.client || issues.items || Object.keys(issues.lines).length)
  /** Número de la emitida que se está editando (o null si es nueva / borrador). */
  const editingNumber = draft?.editingNumber ?? null

  const blocked = () => {
    setShowErrors(true)
    toast.error('Revisa estos datos', issues.client ?? issues.items ?? 'Hay ítems sin completar.')
  }

  const saveDraft = async () => {
    const d = useDraft.getState().draft
    if (!d) return
    if (d.editingNumber) return saveChanges()
    if (!hasClient(d)) {
      setShowErrors(true)
      toast.error(d.manualClient ? 'Revisa los datos de tu cliente' : 'Elige un cliente primero', 'Así sabremos para quién es el borrador.')
      return
    }
    try {
      const q = await save.mutateAsync(d)
      useDraft.setState((s) => ({ draft: s.draft ? { ...s.draft, quotationId: q.id } : s.draft, dirty: false }))
      toast.success('Borrador guardado', 'Lo encontrarás en Mis cotizaciones.')
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  }

  /** Guarda los cambios de una emitida: conserva su número y vuelve a "Emitida". */
  const saveChanges = async () => {
    const d = useDraft.getState().draft
    if (!d?.editingNumber) return
    if (hasBlocking) return blocked()
    try {
      const q = await update.mutateAsync(d)
      toast.success(`Cotización ${q.number ?? d.editingNumber} actualizada`, 'Conserva su número. Vuelve a enviarla para que tu cliente tenga la versión nueva.')
      await leaveEditor(`/cotizaciones/${q.id}`)
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  }

  const emit = async () => {
    const d = useDraft.getState().draft
    if (!d) return
    if (d.editingNumber) return saveChanges()
    if (hasBlocking) return blocked()
    try {
      const q = await issue.mutateAsync(d)
      // El borrador local se limpia al llegar a la confirmación (ver QuotationReadyPage):
      // limpiarlo aquí haría que el asistente se reinicie antes de navegar.
      navigate(`/cotizaciones/${q.id}/lista`, { replace: true, state: { justIssued: true } })
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  }

  /** Deja de editar la emitida sin guardar y vuelve a su detalle. */
  const cancelEdit = () => {
    const id = useDraft.getState().draft?.quotationId
    void leaveEditor(id ? `/cotizaciones/${id}` : '/cotizaciones')
  }

  /**
   * Sale del editor. El borrador local lo limpia la página de destino al llegar
   * (`leftEditor`): si se limpiara aquí, el editor (aún en pantalla mientras carga
   * la página siguiente) empezaría uno nuevo y redirigiría al primer paso.
   */
  const leaveEditor = (to: string) => navigate(to, { replace: true, state: { leftEditor: true } })

  return {
    saveDraft,
    saveChanges,
    emit,
    cancelEdit,
    editingNumber,
    saving: save.isPending,
    issuing: issue.isPending || update.isPending,
    updating: update.isPending,
    issues,
    showErrors,
    setShowErrors,
    hasBlocking,
  }
}
