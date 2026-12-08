import type { ReactNode } from 'react'
import { AnimatedMoney } from '@/components/ui/AnimatedMoney'
import type { Currency } from '@/types/domain'

/** Total siempre visible en móvil, justo encima de la barra de navegación. */
export function MobileTotalBar({ total, currency, action, itemsCount }: { total: string; currency: Currency; action: ReactNode; itemsCount: number }) {
  return (
    <div className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 px-3 md:hidden">
      <div className="mx-auto flex max-w-lg items-center gap-3 rounded-[22px] border border-line bg-surface/95 p-3 pl-4 shadow-lift backdrop-blur-md">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink-2">
            Total · {itemsCount} {itemsCount === 1 ? 'ítem' : 'ítems'}
          </p>
          <AnimatedMoney value={total} currency={currency} className="text-xl font-extrabold text-ink" symbolClassName="text-sm" />
        </div>
        {action}
      </div>
    </div>
  )
}
