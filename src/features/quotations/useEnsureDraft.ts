import { useEffect } from 'react'
import { useQuoteSettings } from '@/features/settings/hooks'
import { useDraft } from './draftStore'

/** Garantiza que exista un borrador en curso (si se entra directo por URL). */
export function useEnsureDraft() {
  const draft = useDraft((s) => s.draft)
  const { data: settings } = useQuoteSettings()
  useEffect(() => {
    if (!draft && settings) useDraft.getState().start(settings)
  }, [draft, settings])
  return draft
}
