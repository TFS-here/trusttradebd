import { forwardRef } from 'react';

const VARIANT_CLASSES = {
  primary:
    'bg-brand-light-500 dark:bg-brand-500 text-ink-primary border border-transparent hover:bg-brand-400 active:bg-brand-700',
  secondary:
    'bg-transparent border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary hover:bg-canvas-light dark:hover:bg-surface-raised',
  ghost:
    'bg-transparent border border-transparent text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary hover:bg-canvas-light dark:hover:bg-surface-raised',
  danger:
    'bg-status-hold-light dark:bg-status-hold text-ink-primary border border-transparent hover:opacity-90 active:opacity-80',
};

const SIZE_CLASSES = {
  sm: 'px-3 py-2 text-[13px] leading-none',
  md: 'px-4 py-[10px] text-[14px] leading-none',
};

/**
 * Shared Vault & Ledger button primitive.
 * Supports polymorphic rendering via `as` (e.g. `as={Link}`) while keeping
 * consistent radius (8px / md), 600 weight, and quiet state transitions.
 */
const Button = forwardRef(function Button(
  {
    as: Component = 'button',
    variant = 'primary',
    size = 'md',
    type,
    disabled = false,
    loading = false,
    className = '',
    children,
    ...props
  },
  ref
) {
  const variantCls = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const isButton = Component === 'button';

  return (
    <Component
      ref={ref}
      type={isButton ? type || 'button' : undefined}
      disabled={isButton ? disabled || loading : undefined}
      aria-disabled={!isButton && (disabled || loading) ? 'true' : undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-semibold select-none transition-colors duration-150 disabled:opacity-45 disabled:cursor-not-allowed ${variantCls} ${sizeCls} ${className}`}
      {...props}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin shrink-0"
        />
      )}
      {children}
    </Component>
  );
});

export default Button;
