import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

const BORDER_ACCENT = {
  success: 'border-l-brand-light-500 dark:border-l-brand-500',
  error: 'border-l-status-hold-light dark:border-l-status-hold',
  warning: 'border-l-seal-light dark:border-l-seal',
  info: 'border-l-ink-tertiary-light dark:border-l-ink-tertiary',
};

const ToastItem = ({ item, onDismiss }) => {
  const { id, type = 'info', title, message, duration = 4000 } = item;
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(duration);
  const startedAtRef = useRef(Date.now());

  useEffect(() => {
    if (duration <= 0 || paused) return undefined;

    startedAtRef.current = Date.now();
    const timer = setTimeout(() => {
      onDismiss(id);
    }, remainingRef.current);

    return () => {
      clearTimeout(timer);
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(0, remainingRef.current - elapsed);
    };
  }, [id, duration, paused, onDismiss]);

  const accentCls = BORDER_ACCENT[type] || BORDER_ACCENT.info;
  const role = type === 'error' ? 'alert' : 'status';

  return (
    <motion.div
      layout
      role={role}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      transition={{ duration: 0.15, ease: 'easeOut' }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-md border border-border-hairline-light dark:border-border-hairline border-l-4 ${accentCls} bg-surface-light dark:bg-surface-raised shadow-overlay-light dark:shadow-overlay`}
    >
      <div className="flex-1 min-w-0">
        {title && (
          <p className="text-[13px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
            {title}
          </p>
        )}
        <p className="text-[13px]/[1.5] text-ink-secondary-light dark:text-ink-secondary break-words">
          {message}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(id)}
        aria-label="Dismiss notification"
        className="p-1 -mr-1 -mt-0.5 rounded-sm text-ink-tertiary-light dark:text-ink-tertiary hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150 shrink-0"
      >
        <X className="w-4 h-4" strokeWidth={1.5} />
      </button>
    </motion.div>
  );
};

export const ToastStack = ({ toasts, onDismiss }) => (
  <div
    aria-live="polite"
    aria-atomic="false"
    className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
  >
    <AnimatePresence initial={false}>
      {toasts.map((item) => (
        <ToastItem key={item.id} item={item} onDismiss={onDismiss} />
      ))}
    </AnimatePresence>
  </div>
);

export default ToastItem;
