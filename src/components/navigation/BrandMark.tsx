import { useId } from 'react'
import { cn } from '@/utils/cn'

const TAG_PATH = 'M13 17 H39 a5 5 0 0 1 3.6 1.5 L55.4 29.3 a4 4 0 0 1 0 5.4 L42.6 45.5 A5 5 0 0 1 39 47 H13 a7 7 0 0 1 -7 -7 V24 a7 7 0 0 1 7 -7 Z'

/**
 * Logotipo provisional: etiqueta de precio morada ("Cotiza" es un nombre de trabajo).
 * `variant="line"`: etiqueta en contorno, para el menú principal y el pie de página.
 */
export function BrandMark({
  className,
  withText = true,
  size = 'md',
  variant = 'color',
}: {
  className?: string
  withText?: boolean
  size?: 'sm' | 'md' | 'lg'
  variant?: 'color' | 'line'
}) {
  const id = useId().replace(/:/g, '')
  const iconSize = size === 'lg' ? 'size-12 sm:size-14' : size === 'sm' ? 'size-7' : variant === 'line' ? 'size-8' : 'size-10'
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      {variant === 'line' ? (
        <svg viewBox="0 0 64 64" className={cn('shrink-0 text-primary', iconSize)} aria-hidden="true">
          <g transform="rotate(-45 32 32)" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinejoin="round">
            <path d={TAG_PATH} />
            <circle cx="42" cy="32" r="3.6" />
          </g>
        </svg>
      ) : (
        <svg viewBox="0 0 64 64" className={cn('shrink-0 drop-shadow-[0_6px_10px_rgb(104_84_217/0.35)]', iconSize)} aria-hidden="true">
          <defs>
            <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#A592FA" />
              <stop offset="1" stopColor="#6A4FE0" />
            </linearGradient>
          </defs>
          <g transform="rotate(-45 32 32)">
            <path d={TAG_PATH} fill={`url(#${id}g)`} />
            <path d="M13 18.5 H38" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
            <circle cx="43" cy="32" r="4.2" fill="#FFFFFF" />
          </g>
        </svg>
      )}
      {withText && (
        <span
          className={cn(
            'tracking-tight text-ink',
            variant === 'line' ? 'font-bold' : 'font-extrabold',
            size === 'lg' ? 'text-[2rem] sm:text-[2.375rem]' : size === 'sm' ? 'text-lg' : variant === 'line' ? 'text-[1.3125rem]' : 'text-[1.375rem]',
          )}
        >
          Cotiza
        </span>
      )}
    </span>
  )
}
