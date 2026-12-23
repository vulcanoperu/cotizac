import { IdCard, Mail, MapPin, Phone, User, Users } from 'lucide-react'
import { useState } from 'react'
import { TextField } from '@/components/forms/Field'
import { Button } from '@/components/ui/Button'
import { Disclosure } from '@/components/ui/Disclosure'
import type { ManualClient } from '@/types/domain'
import type { ManualClientErrors } from '../manualClient'

interface ManualClientFormProps {
  value: ManualClient
  errors: ManualClientErrors
  onChange: (patch: Partial<ManualClient>) => void
  /** Volver al camino normal: elegir un cliente registrado */
  onPickSaved: () => void
}

/** Paso 1 de la cotización en blanco: los datos del cliente se escriben a mano y no se registran. */
export function ManualClientForm({ value, errors, onChange, onPickSaved }: ManualClientFormProps) {
  // Si hay un error en "Más datos", se abre una vez para que se vea (y ya no se vuelve a cerrar solo).
  const [forceOpen, setForceOpen] = useState(false)
  if (!forceOpen && (errors.documentNumber || errors.phone || errors.email || errors.address)) setForceOpen(true)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-5 rounded-card border border-line/70 bg-surface p-5 shadow-soft sm:p-6">
        <TextField
          label="Nombre de tu cliente"
          placeholder="Persona o empresa"
          autoComplete="off"
          leading={<User className="size-5" aria-hidden="true" />}
          value={value.name}
          error={errors.name}
          onChange={(e) => onChange({ name: e.target.value })}
        />
        <Disclosure
          key={String(forceOpen)}
          label="Más datos"
          description="DNI o RUC, teléfono, correo y dirección"
          defaultOpen={forceOpen || Boolean(value.documentNumber || value.phone || value.email || value.address)}
        >
          <TextField
            label="DNI o RUC"
            optional
            inputMode="numeric"
            autoComplete="off"
            maxLength={11}
            leading={<IdCard className="size-5" aria-hidden="true" />}
            value={value.documentNumber}
            error={errors.documentNumber}
            onChange={(e) => onChange({ documentNumber: e.target.value.replace(/\D/g, '').slice(0, 11) })}
          />
          <TextField
            label="Teléfono"
            optional
            type="tel"
            inputMode="tel"
            autoComplete="off"
            maxLength={20}
            leading={<Phone className="size-5" aria-hidden="true" />}
            value={value.phone}
            error={errors.phone}
            onChange={(e) => onChange({ phone: e.target.value })}
          />
          <TextField
            label="Correo"
            optional
            type="email"
            autoComplete="off"
            leading={<Mail className="size-5" aria-hidden="true" />}
            value={value.email}
            error={errors.email}
            onChange={(e) => onChange({ email: e.target.value })}
          />
          <TextField
            label="Dirección"
            optional
            autoComplete="off"
            leading={<MapPin className="size-5" aria-hidden="true" />}
            value={value.address}
            error={errors.address}
            onChange={(e) => onChange({ address: e.target.value })}
          />
        </Disclosure>
      </div>
      <Button variant="ghost" size="md" onClick={onPickSaved} icon={<Users className="size-5" aria-hidden="true" />} className="self-start whitespace-normal">
        Elegir un cliente guardado
      </Button>
    </div>
  )
}
