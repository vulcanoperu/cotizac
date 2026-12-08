import type { ChangeEvent } from 'react'
import { SelectField } from '@/components/forms/Field'
import type { ProductCategoryNode } from '@/types/domain'

interface CategorySelectProps {
  label: string
  tree: ProductCategoryNode[]
  value: string
  onChange: (value: string) => void
  /** Texto de la opción vacía ("Sin categoría" / "Todas las categorías") */
  emptyLabel: string
  hideLabel?: boolean
  hint?: string
  optional?: boolean
  className?: string
  disabled?: boolean
}

/**
 * Lista nativa (accesible y cómoda en el celular). Las subcategorías se muestran con
 * su ruta completa ("Impresos › Tarjetas") para que se entiendan también al oírlas.
 */
export function CategorySelect({ label, tree, value, onChange, emptyLabel, hideLabel, hint, optional, className, disabled }: CategorySelectProps) {
  return (
    <SelectField
      label={label}
      hideLabel={hideLabel}
      hint={hint}
      optional={optional}
      className={className}
      disabled={disabled}
      value={value}
      onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value)}
    >
      <option value="">{emptyLabel}</option>
      {tree.map((cat) => [
        <option key={cat.id} value={cat.id}>
          {cat.name}
        </option>,
        ...cat.children.map((sub) => (
          <option key={sub.id} value={sub.id}>
            {`${cat.name} › ${sub.name}`}
          </option>
        )),
      ])}
    </SelectField>
  )
}
