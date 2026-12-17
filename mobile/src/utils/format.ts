import type { ThemePalette } from '../theme/tokens';
import type { EscrowState } from '../types/models';

export function formatBDT(amount: number | undefined | null): string {
  const num = Number(amount || 0);
  const formatted = num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `৳${formatted}`;
}

export function formatShortDate(dateValue?: string): string {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateValue?: string): string {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export interface EscrowBadgeMeta {
  label: string;
  textColor: string;
  bgColor: string;
  borderColor: string;
}

export function getEscrowBadgeMeta(state: EscrowState, palette: ThemePalette): EscrowBadgeMeta {
  switch (state) {
    case 'LOCKED':
      return {
        label: 'Escrow Locked',
        textColor: palette.seal,
        bgColor: palette.sealSoft,
        borderColor: palette.seal,
      };
    case 'SHIPPED':
      return {
        label: 'In Transit',
        textColor: palette.statusShipped,
        bgColor: palette.statusShippedSoft,
        borderColor: palette.statusShipped,
      };
    case 'DELIVERED':
      return {
        label: 'Delivered (24h Window)',
        textColor: palette.statusDelivered,
        bgColor: palette.statusDeliveredSoft,
        borderColor: palette.statusDelivered,
      };
    case 'ON_HOLD':
      return {
        label: 'Disputed / On Hold',
        textColor: palette.statusHoldText,
        bgColor: palette.statusHoldSoft,
        borderColor: palette.statusHold,
      };
    case 'RELEASED':
      return {
        label: 'Completed & Released',
        textColor: palette.brandLight,
        bgColor: palette.brandSoft,
        borderColor: palette.brand,
      };
    case 'REFUNDED':
      return {
        label: 'Refunded',
        textColor: palette.statusNeutral,
        bgColor: palette.statusNeutralSoft,
        borderColor: palette.statusNeutral,
      };
    case 'RETURNED':
      return {
        label: 'Returned',
        textColor: palette.statusNeutral,
        bgColor: palette.statusNeutralSoft,
        borderColor: palette.statusNeutral,
      };
    case 'EXPIRED':
      return {
        label: 'Payment Expired',
        textColor: palette.statusNeutral,
        bgColor: palette.statusNeutralSoft,
        borderColor: palette.statusNeutral,
      };
    case 'PENDING_PAYMENT':
    default:
      return {
        label: 'Pending Payment',
        textColor: palette.seal,
        bgColor: palette.sealSoft,
        borderColor: palette.border,
      };
  }
}
