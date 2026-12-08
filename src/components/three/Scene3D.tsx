import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { usePreferences } from '@/stores/preferences'
import { cn } from '@/utils/cn'
import { hasWebGL, isConstrainedDevice } from './webgl'

// Three.js + R3F + Drei se cargan en un chunk separado, solo cuando hace falta.
const DocumentScene = lazy(() => import('./DocumentScene'))

class SceneErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

interface Scene3DProps {
  /** Ilustración estática equivalente: se muestra mientras carga, sin WebGL o con 3D desactivado */
  fallback: ReactNode
  variant?: 'document' | 'celebrate'
  className?: string
}

/**
 * Contenedor de escenas 3D con todas las salvaguardas:
 * - desactivable desde Apariencia, sin WebGL, en móviles o en dispositivos modestos → SVG
 * - carga diferida y solo cuando entra en pantalla (IntersectionObserver)
 * - se pausa al salir de pantalla
 */
export function Scene3D({ fallback, variant = 'document', className }: Scene3DProps) {
  const effects3d = usePreferences((s) => s.effects3d)
  const reduceMotion = usePreferences((s) => s.reduceMotion)
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const [everVisible, setEverVisible] = useState(false)
  // En pantallas pequeñas la ilustración SVG es visualmente equivalente y ahorra ~245 KB (gzip) de Three.js.
  const [capable] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches && hasWebGL() && !isConstrainedDevice(),
  )

  useEffect(() => {
    const el = ref.current
    if (!el || !('IntersectionObserver' in window)) {
      setVisible(true)
      setEverVisible(true)
      return
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        const v = Boolean(entry?.isIntersecting)
        setVisible(v)
        if (v) setEverVisible(true)
      },
      { rootMargin: '120px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const use3D = effects3d && capable && everVisible

  return (
    <div ref={ref} className={cn('relative', className)} aria-hidden="true">
      {use3D ? (
        <SceneErrorBoundary fallback={fallback}>
          <Suspense fallback={fallback}>
            <DocumentScene active={visible} variant={variant} reduceMotion={reduceMotion} />
          </Suspense>
        </SceneErrorBoundary>
      ) : (
        fallback
      )}
    </div>
  )
}
