import { Box, Monitor, Moon, Sun, Type, Volume2, Zap } from 'lucide-react'
import { Segmented } from '@/components/forms/Segmented'
import { Switch } from '@/components/forms/Switch'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Card } from '@/components/ui/Card'
import { playSound } from '@/lib/sound'
import { usePreferences } from '@/stores/preferences'

/** Las preferencias se aplican al instante y se recuerdan en este dispositivo. */
export default function AppearanceSettingsPage() {
  const p = usePreferences()
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader back={{ to: '/configuracion', label: 'Configuración' }} title="Apariencia y accesibilidad" description="Los cambios se aplican al instante." />
      <div className="flex flex-col gap-4">
        <Card className="p-5 sm:p-6">
          <Segmented
            label="Tema"
            size="lg"
            value={p.theme}
            onChange={p.setTheme}
            hint="El tema claro es el recomendado. El oscuro está en versión preliminar."
            options={[
              { value: 'light', label: 'Claro', icon: <Sun className="size-5" aria-hidden="true" /> },
              { value: 'dark', label: 'Oscuro', icon: <Moon className="size-5" aria-hidden="true" /> },
              { value: 'system', label: 'Sistema', icon: <Monitor className="size-5" aria-hidden="true" /> },
            ]}
          />
        </Card>
        <Card className="flex flex-col p-2">
          <Switch icon={<Type className="size-5" aria-hidden="true" />} label="Texto más grande" description="Aumenta el tamaño de todas las letras." checked={p.largeText} onChange={p.setLargeText} />
          <div className="mx-4 h-px bg-line" />
          <Switch icon={<Zap className="size-5" aria-hidden="true" />} label="Reducir animaciones" description="Quita movimientos y transiciones. Todo sigue funcionando igual." checked={p.reduceMotion} onChange={p.setReduceMotion} />
          <div className="mx-4 h-px bg-line" />
          <Switch icon={<Box className="size-5" aria-hidden="true" />} label="Ilustraciones 3D" description="Ilustraciones y cambios de pantalla en 3D. Desactívalas si tu equipo va lento." checked={p.effects3d} onChange={p.setEffects3d} />
          <div className="mx-4 h-px bg-line" />
          <Switch
            icon={<Volume2 className="size-5" aria-hidden="true" />}
            label="Sonidos"
            description="Sonidos suaves al tocar, guardar, eliminar o archivar."
            checked={p.sounds}
            onChange={(v) => {
              p.setSounds(v)
              if (v) playSound('success')
            }}
          />
        </Card>
      </div>
    </div>
  )
}
