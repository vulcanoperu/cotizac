import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { DecimalField } from '@/components/forms/DecimalField'
import { Segmented } from '@/components/forms/Segmented'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { TotalsSummary } from '@/features/quotations/components/TotalsSummary'

describe('Segmented', () => {
  function Harness() {
    const [v, setV] = useState<'a' | 'b' | 'c'>('a')
    return (
      <Segmented
        label="Opción"
        value={v}
        onChange={setV}
        options={[
          { value: 'a', label: 'Uno' },
          { value: 'b', label: 'Dos' },
          { value: 'c', label: 'Tres' },
        ]}
      />
    )
  }

  it('es un radiogroup accesible navegable con flechas', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    expect(screen.getByRole('radiogroup', { name: 'Opción' })).toBeInTheDocument()
    const uno = screen.getByRole('radio', { name: 'Uno' })
    expect(uno).toHaveAttribute('aria-checked', 'true')
    uno.focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: 'Dos' })).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(screen.getByRole('radio', { name: 'Tres' })).toHaveAttribute('aria-checked', 'true')
  })
})

describe('DecimalField', () => {
  function Harness() {
    const [v, setV] = useState('')
    return (
      <>
        <DecimalField label="Precio" prefix="S/" value={v} onChange={setV} />
        <output data-testid="out">{v}</output>
      </>
    )
  }

  it('tiene etiqueta visible y normaliza coma decimal', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const input = screen.getByLabelText('Precio')
    expect(input).toHaveAttribute('inputmode', 'decimal')
    await user.type(input, '12,505')
    expect(screen.getByTestId('out')).toHaveTextContent('12.50')
  })
})

describe('StatusBadge', () => {
  it('comunica el estado con texto, no solo con color', () => {
    render(<StatusBadge status="accepted" />)
    expect(screen.getByText('Aceptada')).toBeInTheDocument()
  })
})

describe('TotalsSummary', () => {
  it('muestra el desglose y el total exacto para lectores de pantalla', () => {
    render(
      <TotalsSummary totals={{ itemsTotal: '820.00', globalDiscount: '0.00', subtotal: '820.00', tax: '147.60', total: '967.60' }} currency="PEN" taxMode="excluded" taxRate="18" />,
    )
    expect(screen.getByText('IGV (18%)')).toBeInTheDocument()
    expect(screen.getByText('S/ 147.60')).toBeInTheDocument()
    expect(screen.getByText('S/ 967.60')).toBeInTheDocument()
  })

  it('oculta el IGV cuando la cotización es sin IGV', () => {
    render(<TotalsSummary totals={{ itemsTotal: '360.00', globalDiscount: '0.00', subtotal: '360.00', tax: '0.00', total: '360.00' }} currency="USD" taxMode="none" taxRate="18" />)
    expect(screen.queryByText(/IGV/)).not.toBeInTheDocument()
    expect(screen.getByText('US$ 360.00')).toBeInTheDocument()
  })
})
