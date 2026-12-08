import { m, type HTMLMotionProps } from 'motion/react'
import type { ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { pressTap } from '@/components/motion/tokens'
import { cn } from '@/utils/cn'
import { Spinner } from './Spinner'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'accent' | 'danger' | 'success'
export type ButtonSize = 'lg' | 'md' | 'sm'

const base =
  'relative inline-flex select-none items-center justify-center gap-2.5 font-semibold whitespace-nowrap ' +
  'rounded-control transition-[background-color,box-shadow,color] duration-150 ' +
  'disabled:cursor-not-allowed disabled:opacity-55 aria-disabled:cursor-not-allowed aria-disabled:opacity-55'

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-on-primary shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_8px_20px_-8px_color-mix(in_oklab,var(--c-primary)_70%,transparent)] hover:bg-primary-strong',
  secondary: 'bg-surface text-ink border border-line-strong hover:bg-surface-2 shadow-hair',
  ghost: 'bg-transparent text-primary hover:bg-primary-softer',
  accent: 'bg-accent text-on-accent hover:brightness-[1.03] shadow-[inset_0_1px_0_rgb(255_255_255/0.4)]',
  danger: 'bg-danger-soft text-danger-ink hover:brightness-95',
  success: 'bg-success text-white hover:brightness-110',
}

const sizes: Record<ButtonSize, string> = {
  lg: 'h-14 px-6 text-[1.0625rem]',
  md: 'h-12 px-5 text-base',
  sm: 'h-11 px-4 text-[0.9375rem]',
}

interface CommonProps {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: ReactNode
  iconRight?: ReactNode
  block?: boolean
  className?: string
  children?: ReactNode
}

export interface ButtonProps extends CommonProps, Omit<HTMLMotionProps<'button'>, 'children' | 'className'> {
  loading?: boolean
}

export function Button({
  variant = 'primary',
  size = 'lg',
  icon,
  iconRight,
  block,
  loading,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <m.button
      type={type}
      whileTap={disabled || loading ? undefined : pressTap}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(base, variants[variant], sizes[size], block && 'w-full', className)}
      {...rest}
    >
      {loading ? <Spinner className="size-5" /> : icon}
      {children}
      {!loading && iconRight}
    </m.button>
  )
}

const MotionLink = m.create(Link)

type MotionConflicts = 'onAnimationStart' | 'onAnimationEnd' | 'onDrag' | 'onDragStart' | 'onDragEnd' | 'onDragOver'
export interface ButtonLinkProps extends CommonProps, Omit<LinkProps, 'children' | 'className' | MotionConflicts> {}

export function ButtonLink({ variant = 'primary', size = 'lg', icon, iconRight, block, className, children, ...rest }: ButtonLinkProps) {
  return (
    <MotionLink
      whileTap={pressTap}
      className={cn(base, variants[variant], sizes[size], block && 'w-full', className)}
      {...rest}
    >
      {icon}
      {children}
      {iconRight}
    </MotionLink>
  )
}
