export const ESCROW_STATUS_META = {
  PENDING_PAYMENT: {
    label: 'Awaiting payment',
    variant: 'awaiting',
  },
  LOCKED: {
    label: 'In escrow',
    variant: 'seal',
  },
  SHIPPED: {
    label: 'Shipped',
    variant: 'shipped',
  },
  DELIVERED: {
    label: 'Delivered',
    variant: 'delivered',
  },
  RELEASED: {
    label: 'Released',
    variant: 'released',
  },
  ON_HOLD: {
    label: 'Under dispute',
    variant: 'hold',
  },
  REFUNDED: {
    label: 'Refunded',
    variant: 'neutral',
  },
  RETURNED: {
    label: 'Returned',
    variant: 'neutral',
  },
};

const DOT_COLOR_CLASSES = {
  seal: 'bg-seal-light dark:bg-seal',
  shipped: 'bg-status-shipped-light dark:bg-status-shipped',
  delivered: 'bg-status-delivered-light dark:bg-status-delivered',
  released: 'bg-brand-light-500 dark:bg-brand-500',
  brand: 'bg-brand-light-500 dark:bg-brand-500',
  hold: 'bg-status-hold-light dark:bg-status-hold',
  neutral: 'bg-status-neutral-light dark:bg-status-neutral',
};

/**
 * Shared Vault & Ledger badge primitive.
 * Renders a 4px status dot beside sentence-case 12px/600 text inside a 4px-radius frame.
 */
const Badge = ({ variant = 'neutral', showDot = true, className = '', children }) => {
  if (variant === 'awaiting') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[12px]/[1.4] font-semibold border border-border-light dark:border-border text-ink-tertiary-light dark:text-ink-tertiary ${className}`}
      >
        {children}
      </span>
    );
  }

  const dotClass = DOT_COLOR_CLASSES[variant] || DOT_COLOR_CLASSES.neutral;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[12px]/[1.4] font-semibold border border-border-hairline-light dark:border-border-hairline text-ink-primary-light dark:text-ink-primary ${className}`}
    >
      {showDot && <span aria-hidden="true" className={`w-1 h-1 rounded-full shrink-0 ${dotClass}`} />}
      <span>{children}</span>
    </span>
  );
};

export const EscrowStatusBadge = ({ status, className = '' }) => {
  const meta = ESCROW_STATUS_META[status] || {
    label: status ? String(status).replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : 'Unknown',
    variant: 'neutral',
  };

  return (
    <Badge variant={meta.variant} className={className}>
      {meta.label}
    </Badge>
  );
};

const RETURN_COURIER_STATUSES = ['Returning', 'Returned to Seller', 'Partial Delivery'];

export const CourierStatusBadge = ({ status, prefix = '', className = '' }) => {
  if (!status) return null;
  const variant =
    status === 'Delivered'
      ? 'delivered'
      : RETURN_COURIER_STATUSES.includes(status)
      ? 'hold'
      : 'shipped';

  return (
    <Badge variant={variant} className={className}>
      {prefix ? `${prefix}${status}` : status}
    </Badge>
  );
};

export default Badge;
