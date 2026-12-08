import { ContactShadows, RoundedBox } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils, type Group } from 'three'

/**
 * Documento de cotización 3D estilo clay.
 * - frameloop="demand": solo se renderiza mientras hay animación o el puntero se mueve.
 * - Geometrías primitivas ligeras, sin texturas ni modelos externos.
 * - R3F libera geometrías y materiales al desmontar.
 */

const CLAY = { roughness: 0.62, metalness: 0 } as const

function Capsule({ from, to, radius, color }: { from: [number, number]; to: [number, number]; radius: number; color: string }) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const length = Math.hypot(dx, dy)
  return (
    <mesh position={[(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, 0]} rotation={[0, 0, Math.atan2(dy, dx) - Math.PI / 2]}>
      <capsuleGeometry args={[radius, length, 6, 12]} />
      <meshStandardMaterial color={color} {...CLAY} />
    </mesh>
  )
}

function easeOutBack(t: number) {
  const c1 = 1.5
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

function DocumentModel({ variant, reduceMotion }: { variant: 'document' | 'celebrate'; reduceMotion: boolean }) {
  const group = useRef<Group>(null)
  const coin = useRef<Group>(null)
  const target = useRef({ x: 0, y: 0 })
  const intro = useRef(reduceMotion ? 1 : 0)
  const { invalidate, gl } = useThree()

  useEffect(() => {
    invalidate()
    if (reduceMotion) return
    const onMove = (e: PointerEvent) => {
      const rect = gl.domElement.getBoundingClientRect()
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
      target.current = { x: MathUtils.clamp(nx, -1.5, 1.5), y: MathUtils.clamp(ny, -1.5, 1.5) }
      invalidate()
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [gl, invalidate, reduceMotion])

  useFrame((_, delta) => {
    const g = group.current
    const c = coin.current
    if (!g || !c) return
    let moving = false

    if (intro.current < 1) {
      intro.current = Math.min(1, intro.current + delta / (variant === 'celebrate' ? 0.9 : 0.7))
      moving = true
    }
    const k = easeOutBack(intro.current)
    g.scale.setScalar(0.7 + 0.3 * k)
    g.position.y = (1 - k) * -0.4

    // Inclinación suave hacia el puntero (máx ~14°)
    const rx = 0.1 + target.current.y * 0.18
    const ry = -0.32 + target.current.x * 0.25
    const damp = 1 - Math.pow(0.0015, delta)
    g.rotation.x = MathUtils.lerp(g.rotation.x, rx, damp)
    g.rotation.y = MathUtils.lerp(g.rotation.y, ry, damp)
    if (Math.abs(g.rotation.x - rx) > 0.001 || Math.abs(g.rotation.y - ry) > 0.001) moving = true

    // Moneda/sello: giro de entrada
    const spin = variant === 'celebrate' ? Math.PI * 2 : Math.PI
    c.rotation.y = (1 - k) * spin
    c.scale.setScalar(Math.max(0.001, k))

    if (moving) invalidate()
  })

  return (
    <group ref={group} rotation={[0.1, -0.32, 0]}>
      {/* hoja posterior */}
      <RoundedBox args={[1.9, 2.5, 0.12]} radius={0.12} smoothness={4} position={[-0.28, 0.06, -0.26]} rotation={[0, 0, 0.16]}>
        <meshStandardMaterial color="#8F7DF0" {...CLAY} />
      </RoundedBox>
      {/* hoja principal */}
      <RoundedBox args={[1.9, 2.5, 0.14]} radius={0.14} smoothness={4}>
        <meshStandardMaterial color="#FFFFFF" {...CLAY} />
      </RoundedBox>
      {/* contenido del documento */}
      <RoundedBox args={[0.8, 0.2, 0.06]} radius={0.06} position={[-0.35, 0.86, 0.09]}>
        <meshStandardMaterial color="#6854D9" {...CLAY} />
      </RoundedBox>
      {[1.3, 1.0, 1.15].map((w, i) => (
        <RoundedBox key={i} args={[w, 0.11, 0.04]} radius={0.04} position={[-0.75 + w / 2, 0.46 - i * 0.26, 0.08]}>
          <meshStandardMaterial color="#DCD7F7" {...CLAY} />
        </RoundedBox>
      ))}
      <RoundedBox args={[0.62, 0.16, 0.05]} radius={0.05} position={[-0.44, -0.46, 0.085]}>
        <meshStandardMaterial color="#BDB3F4" {...CLAY} />
      </RoundedBox>
      {/* sello de confirmación */}
      <group ref={coin} position={[0.86, -0.86, 0.32]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.5, 0.5, 0.18, 48]} />
          <meshStandardMaterial color="#FFB86B" {...CLAY} />
        </mesh>
        <group position={[0, 0, 0.1]}>
          <Capsule from={[-0.2, 0.02]} to={[-0.06, -0.13]} radius={0.06} color="#202438" />
          <Capsule from={[-0.06, -0.13]} to={[0.21, 0.17]} radius={0.06} color="#202438" />
        </group>
      </group>
    </group>
  )
}

export default function DocumentScene({
  active,
  variant,
  reduceMotion,
}: {
  active: boolean
  variant: 'document' | 'celebrate'
  reduceMotion: boolean
}) {
  return (
    <Canvas
      flat
      frameloop={active ? 'demand' : 'never'}
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 5.4], fov: 34 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      style={{ width: '100%', height: '100%' }}
    >
      <ambientLight intensity={1.05} />
      <hemisphereLight args={['#ffffff', '#c9c1f7', 0.8]} />
      <directionalLight position={[3, 5, 4]} intensity={1.9} />
      <directionalLight position={[-4, 1, 2]} intensity={0.35} color="#ffd9b0" />
      <DocumentModel variant={variant} reduceMotion={reduceMotion} />
      <ContactShadows position={[0, -1.6, 0]} opacity={0.32} scale={6} blur={2.6} far={3} color="#3a2c9a" />
    </Canvas>
  )
}
