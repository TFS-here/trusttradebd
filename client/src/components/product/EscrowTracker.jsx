import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check } from 'lucide-react';

const HAPPY_STEPS = [
  { key: 'PAID', label: 'Paid' },
  { key: 'LOCKED', label: 'Locked' },
  { key: 'SHIPPED', label: 'Shipped' },
  { key: 'DELIVERED', label: 'Delivered' },
  { key: 'RELEASED', label: 'Released' },
];

const EXCEPTION_META = {
  ON_HOLD: {
    label: 'Under dispute',
    nodeClass: 'border-status-hold-light dark:border-status-hold bg-status-hold-light dark:bg-status-hold text-ink-primary',
    lineClass: 'bg-status-hold-light dark:bg-status-hold',
    labelClass: 'text-status-hold-light dark:text-[#D17B84]',
  },
  REFUNDED: {
    label: 'Refunded',
    nodeClass: 'border-status-neutral-light dark:border-status-neutral bg-status-neutral-light dark:bg-status-neutral text-ink-primary',
    lineClass: 'bg-status-neutral-light dark:bg-status-neutral',
    labelClass: 'text-ink-secondary-light dark:text-ink-secondary',
  },
  RETURNED: {
    label: 'Returned',
    nodeClass: 'border-status-neutral-light dark:border-status-neutral bg-status-neutral-light dark:bg-status-neutral text-ink-primary',
    lineClass: 'bg-status-neutral-light dark:bg-status-neutral',
    labelClass: 'text-ink-secondary-light dark:text-ink-secondary',
  },
};

const ACTIVE_NODE_STYLES = {
  PAID: 'border-brand-light-500 dark:border-brand-500 bg-brand-light-500/15 dark:bg-brand-500/15 text-brand-light-500 dark:text-brand-400',
  LOCKED: 'border-seal-light dark:border-seal bg-seal-light/15 dark:bg-seal/15 text-seal-light dark:text-seal',
  SHIPPED: 'border-status-shipped-light dark:border-status-shipped bg-status-shipped-light/15 dark:bg-status-shipped/15 text-status-shipped-light dark:text-status-shipped',
  DELIVERED: 'border-status-delivered-light dark:border-status-delivered bg-status-delivered-light/15 dark:bg-status-delivered/15 text-status-delivered-light dark:text-status-delivered',
  RELEASED: 'border-brand-light-500 dark:border-brand-500 bg-brand-light-500 dark:bg-brand-500 text-ink-primary',
};

const DONE_NODE_CLASS =
  'border-brand-light-500 dark:border-brand-500 bg-brand-light-500 dark:bg-brand-500 text-ink-primary';

const UPCOMING_NODE_CLASS =
  'border-border-light dark:border-border bg-surface-light dark:bg-surface text-ink-tertiary-light dark:text-ink-tertiary';

const formatStepTime = (ts) => {
  if (!ts) return null;
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString('en-BD', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

const pad2 = (n) => String(Math.max(0, n)).padStart(2, '0');

const useInspectionCountdown = (active, targetDate) => {
  const compute = () => {
    if (!active || !targetDate) {
      return { text: '00:00:00', progressToZero: 1, isUrgent: true };
    }
    const totalMs = 24 * 3_600_000;
    const diff = Math.max(0, new Date(targetDate).getTime() - Date.now());
    const hours = Math.floor(diff / 3_600_000);
    const minutes = Math.floor((diff % 3_600_000) / 60_000);
    const seconds = Math.floor((diff % 60_000) / 1_000);
    const remainingRatio = Math.min(1, Math.max(0, diff / totalMs));
    return {
      text: `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`,
      progressToZero: 1 - remainingRatio,
      isUrgent: diff <= 4 * 3_600_000,
    };
  };

  const [state, setState] = useState(compute);

  useEffect(() => {
    setState(compute());
    if (!active || !targetDate) return undefined;
    const id = setInterval(() => setState(compute()), 1000);
    return () => clearInterval(id);
  }, [active, targetDate]);

  return state;
};

/**
 * Vault & Ledger signature horizontal Escrow Tracker.
 * Animates completed segments left-to-right (600ms) and pulses the current node
 * once (800ms) only on mount or real status transition.
 */
const EscrowTracker = ({
  status = 'LOCKED',
  escrowHistory = [],
  escrowReleaseDate = null,
  createdAt = null,
  numbered = false,
  compact = false,
  preview = false,
  className = '',
}) => {
  const shouldReduceMotion = useReducedMotion();
  const isException = status === 'ON_HOLD' || status === 'REFUNDED' || status === 'RETURNED';

  // Track status change version so animations never replay on unrelated re-renders
  const prevStatusRef = useRef(status);
  const [transitionKey, setTransitionKey] = useState(0);

  useEffect(() => {
    if (prevStatusRef.current !== status) {
      prevStatusRef.current = status;
      setTransitionKey((k) => k + 1);
    }
  }, [status]);

  const getRawTimestamp = (stepKey) => {
    if (stepKey === 'PAID') {
      const paidEvent = [...escrowHistory].reverse().find((e) => e.to === 'PAID');
      if (paidEvent?.timestamp) return paidEvent.timestamp;
      if (status !== 'PENDING_PAYMENT') {
        const lockEvent = escrowHistory.find((e) => e.to === 'LOCKED');
        return lockEvent?.timestamp || createdAt || null;
      }
      return null;
    }
    const event = [...escrowHistory].reverse().find((e) => e.to === stepKey);
    return event?.timestamp || null;
  };

  // Determine how many happy-path steps were completed
  let currentHappyIndex = -1;
  if (!isException) {
    if (status === 'PENDING_PAYMENT') currentHappyIndex = 0;
    else if (status === 'LOCKED') currentHappyIndex = 1;
    else if (status === 'SHIPPED') currentHappyIndex = 2;
    else if (status === 'DELIVERED') currentHappyIndex = 3;
    else if (status === 'RELEASED') currentHappyIndex = 4;
  } else {
    // Derive completed happy steps prior to branch exception
    const reachedKeys = new Set(escrowHistory.map((e) => e.to));
    let furthest = 1; // At minimum Paid + Locked occurred before dispute/refund/return unless pending
    if (reachedKeys.has('DELIVERED')) furthest = 3;
    else if (reachedKeys.has('SHIPPED')) furthest = 2;
    else if (reachedKeys.has('LOCKED')) furthest = 1;
    else if (reachedKeys.has('PENDING_PAYMENT') && !reachedKeys.has('LOCKED')) furthest = 0;
    currentHappyIndex = furthest;
  }

  const steps = isException
    ? [...HAPPY_STEPS.slice(0, Math.max(2, currentHappyIndex + 1)), { key: status, label: EXCEPTION_META[status].label, isBranch: true }]
    : HAPPY_STEPS;

  const activeIndex = isException ? steps.length - 1 : currentHappyIndex;

  // Resolve 24h inspection deadline when DELIVERED
  const deliveredTs = getRawTimestamp('DELIVERED');
  const resolvedDeadline =
    escrowReleaseDate ||
    (deliveredTs ? new Date(new Date(deliveredTs).getTime() + 24 * 3_600_000).toISOString() : null);

  const showCountdownRing = !preview && status === 'DELIVERED' && Boolean(resolvedDeadline);
  const countdown = useInspectionCountdown(showCountdownRing, resolvedDeadline);

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - countdown.progressToZero);

  return (
    <div className={`w-full ${className}`}>
      <div className="overflow-x-auto pb-1">
        <div className={compact || preview ? 'min-w-[290px] sm:min-w-[420px]' : 'min-w-[460px] sm:min-w-[520px]'}>
          <div
            className="grid items-start"
            style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
          >
            {steps.map((step, index) => {
              const isBranch = Boolean(step.isBranch);
              const isCurrent = index === activeIndex && (status !== 'RELEASED' || preview);
              const isCompleted =
                (!isException && (index < activeIndex || (status === 'RELEASED' && index === 4))) ||
                (isException && !isBranch && index <= currentHappyIndex);
              const isUpcoming = !isCompleted && !isCurrent;

              const leftSegmentFilled = index > 0 && (isCompleted || isCurrent);
              const rightSegmentFilled =
                index < steps.length - 1 &&
                ((!isException && index < activeIndex) || (isException && index <= currentHappyIndex));

              const leftUsesException = isBranch;
              const rightUsesException = isException && index === steps.length - 2;

              const rawTs = getRawTimestamp(step.key);
              const formattedTs = formatStepTime(rawTs);

              const showDeliveredRing = showCountdownRing && step.key === 'DELIVERED';

              return (
                <div key={step.key} className="flex flex-col items-center text-center relative">
                  {/* Node + Horizontal Connectors row */}
                  <div className={`w-full flex items-center justify-center relative ${showCountdownRing ? 'h-16' : 'h-7'}`}>
                    {/* Left half-connector */}
                    {index > 0 && (
                      <div className="absolute left-0 right-1/2 top-1/2 -translate-y-1/2 h-[2px] bg-border-hairline-light dark:bg-border-hairline mr-3">
                        {leftSegmentFilled && (
                          <motion.div
                            key={`left-${index}-${transitionKey}`}
                            style={{ transformOrigin: 'left' }}
                            initial={shouldReduceMotion ? { scaleX: 1 } : { scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{
                              duration: shouldReduceMotion ? 0 : 0.6,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className={`h-full w-full ${
                              leftUsesException
                                ? EXCEPTION_META[status].lineClass
                                : 'bg-brand-light-500 dark:bg-brand-500'
                            }`}
                          />
                        )}
                      </div>
                    )}

                    {/* Right half-connector */}
                    {index < steps.length - 1 && (
                      <div className="absolute left-1/2 right-0 top-1/2 -translate-y-1/2 h-[2px] bg-border-hairline-light dark:bg-border-hairline ml-3">
                        {rightSegmentFilled && (
                          <motion.div
                            key={`right-${index}-${transitionKey}`}
                            style={{ transformOrigin: 'left' }}
                            initial={shouldReduceMotion ? { scaleX: 1 } : { scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{
                              duration: shouldReduceMotion ? 0 : 0.6,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className={`h-full w-full ${
                              rightUsesException
                                ? EXCEPTION_META[status].lineClass
                                : 'bg-brand-light-500 dark:bg-brand-500'
                            }`}
                          />
                        )}
                      </div>
                    )}

                    {/* Node visual */}
                    {showDeliveredRing ? (
                      <motion.div
                        key={`node-ring-${transitionKey}`}
                        initial={{ scale: 1 }}
                        animate={shouldReduceMotion ? { scale: 1 } : { scale: [1, 1.15, 1] }}
                        transition={{ duration: shouldReduceMotion ? 0 : 0.8, times: [0, 0.5, 1], ease: 'easeInOut' }}
                        className="relative z-10 w-16 h-16 flex items-center justify-center bg-surface-light dark:bg-surface rounded-full"
                      >
                        <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                          <circle
                            cx="32"
                            cy="32"
                            r={ringRadius}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            className="text-border-hairline-light dark:text-border-hairline"
                          />
                          <circle
                            cx="32"
                            cy="32"
                            r={ringRadius}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeDasharray={ringCircumference}
                            strokeDashoffset={ringDashOffset}
                            className={
                              countdown.isUrgent
                                ? 'text-status-hold-light dark:text-status-hold transition-[stroke-dashoffset] duration-500'
                                : 'text-status-delivered-light dark:text-status-delivered transition-[stroke-dashoffset] duration-500'
                            }
                          />
                        </svg>
                        <span
                          className="absolute inset-0 flex items-center justify-center font-mono tabular-nums text-[10px] font-semibold text-ink-primary-light dark:text-ink-primary"
                          title="24-hour inspection countdown"
                        >
                          {countdown.text}
                        </span>
                      </motion.div>
                    ) : (
                      <motion.div
                        key={`node-${index}-${isCurrent ? transitionKey : 'static'}`}
                        initial={{ scale: 1 }}
                        animate={
                          isCurrent && !shouldReduceMotion
                            ? { scale: [1, 1.15, 1] }
                            : { scale: 1 }
                        }
                        transition={{ duration: shouldReduceMotion ? 0 : 0.8, times: [0, 0.5, 1], ease: 'easeInOut' }}
                        className={`relative z-10 w-5 h-5 rounded-full border flex items-center justify-center transition-colors duration-150 ${
                          isBranch
                            ? EXCEPTION_META[status].nodeClass
                            : isCompleted && !isCurrent
                            ? DONE_NODE_CLASS
                            : isCurrent
                            ? ACTIVE_NODE_STYLES[step.key] || DONE_NODE_CLASS
                            : UPCOMING_NODE_CLASS
                        }`}
                      >
                        {numbered ? (
                          <span className="font-mono tabular-nums text-[10px] font-semibold leading-none">
                            {index + 1}
                          </span>
                        ) : isCompleted ? (
                          <Check aria-hidden="true" className="w-3 h-3" strokeWidth={2.5} />
                        ) : isCurrent ? (
                          <span aria-hidden="true" className="w-2 h-2 rounded-full bg-current" />
                        ) : null}
                      </motion.div>
                    )}
                  </div>

                  {/* Step label */}
                  <p
                    className={`mt-2 text-[12px] sm:text-[13px]/[1.3] font-medium px-0.5 sm:px-1 ${
                      isBranch
                        ? EXCEPTION_META[status].labelClass
                        : isUpcoming
                        ? 'text-ink-tertiary-light dark:text-ink-tertiary'
                        : 'text-ink-primary-light dark:text-ink-primary'
                    }`}
                  >
                    {step.label}
                  </p>

                  {/* Timestamp */}
                  {formattedTs && (
                    <p className="mt-1 font-mono tabular-nums text-[11px] sm:text-[12px]/[1.3] text-ink-tertiary-light dark:text-ink-tertiary px-0.5 sm:px-1">
                      {formattedTs}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default EscrowTracker;
