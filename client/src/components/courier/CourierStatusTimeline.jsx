import { AlertTriangle, Check, ChevronDown } from 'lucide-react';
import { CourierStatusBadge } from '../ui/Badge';

const COURIER_STEPS = [
  { key: 'Pickup Requested', label: 'Pickup requested' },
  { key: 'In Transit', label: 'In transit' },
  { key: 'Delivered', label: 'Delivered' },
];

const RETURN_STATUSES = ['Returning', 'Returned to Seller', 'Partial Delivery'];

/**
 * CourierStatusTimeline
 * Visually shares the Vault & Ledger step language and hairline rhythm
 * directly underneath EscrowTracker inside OrderDetail.
 */
const CourierStatusTimeline = ({
  courierStatus,
  courierStatusHistory = [],
  trackingNumber = '',
}) => {
  if (!courierStatus && courierStatusHistory.length === 0) {
    return null;
  }

  const isReturnStatus = RETURN_STATUSES.includes(courierStatus);
  const activeIndex = COURIER_STEPS.findIndex((s) => s.key === courierStatus);

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <h3 className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary">
            Courier tracking
          </h3>
          {trackingNumber && (
            <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
              #{trackingNumber}
            </span>
          )}
        </div>
        <CourierStatusBadge status={courierStatus} />
      </div>

      {/* Return warning */}
      {isReturnStatus && (
        <div className="flex items-start gap-2.5 border border-status-hold-light dark:border-status-hold rounded-md px-3.5 py-2.5 text-[13px] text-ink-primary-light dark:text-ink-primary">
          <AlertTriangle
            aria-hidden="true"
            strokeWidth={1.5}
            className="w-4 h-4 text-status-hold-light dark:text-[#D17B84] shrink-0 mt-0.5"
          />
          <span>This parcel is returning to the seller. Check order messages or contact support.</span>
        </div>
      )}

      {/* Stepper aligned to EscrowTracker's 20px circle & 2px hairline language */}
      {!isReturnStatus && (
        <div className="grid grid-cols-3 items-start">
          {COURIER_STEPS.map((step, index) => {
            const isDone = activeIndex > index || courierStatus === 'Delivered';
            const isCurrent = activeIndex === index && courierStatus !== 'Delivered';
            const isUpcoming = !isDone && !isCurrent;

            const leftFilled = index > 0 && (isDone || isCurrent);
            const rightFilled = index < COURIER_STEPS.length - 1 && activeIndex > index;

            return (
              <div key={step.key} className="flex flex-col items-center text-center relative">
                <div className="w-full h-6 flex items-center justify-center relative">
                  {index > 0 && (
                    <div
                      className={`absolute left-0 right-1/2 top-1/2 -translate-y-1/2 h-[2px] mr-3 ${
                        leftFilled
                          ? 'bg-status-shipped-light dark:bg-status-shipped'
                          : 'bg-border-hairline-light dark:bg-border-hairline'
                      }`}
                    />
                  )}
                  {index < COURIER_STEPS.length - 1 && (
                    <div
                      className={`absolute left-1/2 right-0 top-1/2 -translate-y-1/2 h-[2px] ml-3 ${
                        rightFilled
                          ? 'bg-status-shipped-light dark:bg-status-shipped'
                          : 'bg-border-hairline-light dark:bg-border-hairline'
                      }`}
                    />
                  )}

                  <div
                    className={`relative z-10 w-5 h-5 rounded-full border flex items-center justify-center ${
                      isDone
                        ? 'border-status-delivered-light dark:border-status-delivered bg-status-delivered-light dark:bg-status-delivered text-ink-primary'
                        : isCurrent
                        ? 'border-status-shipped-light dark:border-status-shipped bg-status-shipped-light/15 dark:bg-status-shipped/15 text-status-shipped-light dark:text-status-shipped'
                        : 'border-border-light dark:border-border bg-surface-light dark:bg-surface text-ink-tertiary-light dark:text-ink-tertiary'
                    }`}
                  >
                    {isDone ? (
                      <Check aria-hidden="true" className="w-3 h-3" strokeWidth={2.5} />
                    ) : isCurrent ? (
                      <span aria-hidden="true" className="w-2 h-2 rounded-full bg-current" />
                    ) : null}
                  </div>
                </div>

                <p
                  className={`mt-1.5 text-[13px]/[1.3] font-medium px-1 ${
                    isUpcoming
                      ? 'text-ink-tertiary-light dark:text-ink-tertiary'
                      : 'text-ink-primary-light dark:text-ink-primary'
                  }`}
                >
                  {step.label}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Audit history ledger */}
      {courierStatusHistory.length > 0 && (
        <details className="group pt-1">
          <summary className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary cursor-pointer select-none list-none">
            <span>Courier event log ({courierStatusHistory.length})</span>
            <ChevronDown
              aria-hidden="true"
              strokeWidth={1.5}
              className="w-4 h-4 transition-transform duration-150 group-open:rotate-180"
            />
          </summary>
          <div className="mt-3 divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
            {[...courierStatusHistory].reverse().map((event, i) => (
              <div key={i} className="flex items-center justify-between gap-4 py-2.5 text-[13px]">
                <span className="font-medium text-ink-primary-light dark:text-ink-primary">
                  {event.status}
                </span>
                <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary shrink-0">
                  {new Date(event.timestamp).toLocaleString('en-BD', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  })}
                </span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
};

export default CourierStatusTimeline;
