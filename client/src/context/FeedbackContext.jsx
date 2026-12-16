import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import Button from '../components/ui/Button';
import { ToastStack } from '../components/ui/Toast';

const FeedbackContext = createContext(null);

let toastSeq = 0;

function normalizeToastArgs(input, opts = {}) {
  if (typeof input === 'string') {
    return { message: input, type: opts.type || 'info', title: opts.title, duration: opts.duration ?? 4000 };
  }
  return {
    message: input?.message || '',
    type: input?.type || opts.type || 'info',
    title: input?.title || opts.title,
    duration: input?.duration ?? opts.duration ?? 4000,
  };
}

function normalizeConfirmArgs(input) {
  if (typeof input === 'string') {
    return {
      title: 'Confirm action',
      message: input,
      confirmLabel: 'Confirm action',
      cancelLabel: 'Cancel',
      danger: false,
    };
  }
  return {
    title: input?.title || 'Confirm action',
    message: input?.message || '',
    confirmLabel: input?.confirmLabel || (input?.danger ? 'Delete' : 'Confirm action'),
    cancelLabel: input?.cancelLabel || 'Cancel',
    danger: Boolean(input?.danger),
  };
}

function normalizePromptArgs(input) {
  if (typeof input === 'string') {
    return {
      title: 'Enter details',
      message: '',
      label: input,
      placeholder: '',
      defaultValue: '',
      confirmLabel: 'Save',
      cancelLabel: 'Cancel',
      required: true,
      multiline: false,
    };
  }
  return {
    title: input?.title || 'Enter details',
    message: input?.message || '',
    label: input?.label || 'Details',
    placeholder: input?.placeholder || '',
    defaultValue: input?.defaultValue || '',
    confirmLabel: input?.confirmLabel || 'Save',
    cancelLabel: input?.cancelLabel || 'Cancel',
    required: input?.required !== false,
    multiline: Boolean(input?.multiline),
  };
}

/**
 * FeedbackProvider
 * Centralized toast notifications, confirmation modals, and prompt modals.
 * Replaces native browser alert(), confirm(), and prompt() calls.
 */
export const FeedbackProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const [promptState, setPromptState] = useState(null);
  const [promptValue, setPromptValue] = useState('');
  const [promptError, setPromptError] = useState('');

  const previousFocusRef = useRef(null);
  const promptInputRef = useRef(null);
  const confirmBtnRef = useRef(null);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((input, opts) => {
    const normalized = normalizeToastArgs(input, opts);
    if (!normalized.message) return null;
    const id = ++toastSeq;
    setToasts((prev) => [...prev.slice(-4), { id, ...normalized }]);
    return id;
  }, []);

  const toast = useMemo(() => {
    const fn = (input, opts) => pushToast(input, opts);
    fn.success = (message, opts) => pushToast(message, { ...opts, type: 'success' });
    fn.error = (message, opts) => pushToast(message, { ...opts, type: 'error' });
    fn.warning = (message, opts) => pushToast(message, { ...opts, type: 'warning' });
    fn.info = (message, opts) => pushToast(message, { ...opts, type: 'info' });
    fn.dismiss = dismissToast;
    return fn;
  }, [pushToast, dismissToast]);

  const confirm = useCallback((input) => {
    previousFocusRef.current = document.activeElement;
    const config = normalizeConfirmArgs(input);
    return new Promise((resolve) => {
      setConfirmState({ ...config, resolve });
    });
  }, []);

  const prompt = useCallback((input) => {
    previousFocusRef.current = document.activeElement;
    const config = normalizePromptArgs(input);
    setPromptValue(config.defaultValue);
    setPromptError('');
    return new Promise((resolve) => {
      setPromptState({ ...config, resolve });
    });
  }, []);

  const restoreFocus = () => {
    const el = previousFocusRef.current;
    previousFocusRef.current = null;
    if (el && typeof el.focus === 'function') {
      requestAnimationFrame(() => el.focus());
    }
  };

  const closeConfirm = useCallback((result) => {
    setConfirmState((current) => {
      if (current) current.resolve(result);
      return null;
    });
    restoreFocus();
  }, []);

  const closePrompt = useCallback((result) => {
    setPromptState((current) => {
      if (current) current.resolve(result);
      return null;
    });
    setPromptError('');
    restoreFocus();
  }, []);

  const submitPrompt = (e) => {
    e.preventDefault();
    if (!promptState) return;
    const trimmed = promptValue.trim();
    if (promptState.required && !trimmed) {
      setPromptError('Please enter a response before continuing');
      return;
    }
    closePrompt(trimmed);
  };

  useEffect(() => {
    if (confirmState && confirmBtnRef.current) {
      confirmBtnRef.current.focus();
    }
  }, [confirmState]);

  useEffect(() => {
    if (promptState && promptInputRef.current) {
      promptInputRef.current.focus();
    }
  }, [promptState]);

  useEffect(() => {
    if (!confirmState && !promptState) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (promptState) closePrompt(null);
        else if (confirmState) closeConfirm(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmState, promptState, closeConfirm, closePrompt]);

  const value = useMemo(
    () => ({
      toast,
      confirm,
      prompt,
      alert: (message, opts) => pushToast(message, { ...opts, type: opts?.type || 'info' }),
    }),
    [toast, confirm, prompt, pushToast]
  );

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      {/* Level 2 Confirm Dialog */}
      <AnimatePresence>
        {confirmState && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="feedback-confirm-title">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => closeConfirm(false)}
              className="fixed inset-0 bg-canvas-light/70 dark:bg-canvas/70"
            />
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className="relative z-10 w-full max-w-[440px] rounded-lg bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border shadow-overlay-light dark:shadow-overlay p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <h2 id="feedback-confirm-title" className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
                  {confirmState.title}
                </h2>
                <button
                  type="button"
                  onClick={() => closeConfirm(false)}
                  aria-label="Close dialog"
                  className="p-1 -mr-1 -mt-1 rounded-sm text-ink-tertiary-light dark:text-ink-tertiary hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
              {confirmState.message && (
                <p className="mt-2 text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary">
                  {confirmState.message}
                </p>
              )}
              <div className="mt-6 flex items-center justify-end gap-2">
                <Button variant="secondary" onClick={() => closeConfirm(false)}>
                  {confirmState.cancelLabel}
                </Button>
                <Button
                  ref={confirmBtnRef}
                  variant={confirmState.danger ? 'danger' : 'primary'}
                  onClick={() => closeConfirm(true)}
                >
                  {confirmState.confirmLabel}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Level 2 Prompt Dialog */}
      <AnimatePresence>
        {promptState && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="feedback-prompt-title">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => closePrompt(null)}
              className="fixed inset-0 bg-canvas-light/70 dark:bg-canvas/70"
            />
            <motion.form
              onSubmit={submitPrompt}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className="relative z-10 w-full max-w-[480px] rounded-lg bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border shadow-overlay-light dark:shadow-overlay p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <h2 id="feedback-prompt-title" className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
                  {promptState.title}
                </h2>
                <button
                  type="button"
                  onClick={() => closePrompt(null)}
                  aria-label="Close dialog"
                  className="p-1 -mr-1 -mt-1 rounded-sm text-ink-tertiary-light dark:text-ink-tertiary hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
              {promptState.message && (
                <p className="mt-2 text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary">
                  {promptState.message}
                </p>
              )}
              <div className="mt-4">
                <label
                  htmlFor="feedback-prompt-input"
                  className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
                >
                  {promptState.label}
                </label>
                {promptState.multiline ? (
                  <textarea
                    id="feedback-prompt-input"
                    ref={promptInputRef}
                    rows={3}
                    value={promptValue}
                    onChange={(e) => {
                      setPromptValue(e.target.value);
                      if (promptError) setPromptError('');
                    }}
                    placeholder={promptState.placeholder}
                    className={`w-full rounded-sm px-3.5 py-3 text-[15px]/[1.5] bg-surface-light dark:bg-surface text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary border transition-colors duration-150 focus:outline-none ${
                      promptError
                        ? 'border-status-hold-light dark:border-status-hold'
                        : 'border-border-light dark:border-border focus:border-brand-400'
                    }`}
                  />
                ) : (
                  <input
                    id="feedback-prompt-input"
                    ref={promptInputRef}
                    type="text"
                    value={promptValue}
                    onChange={(e) => {
                      setPromptValue(e.target.value);
                      if (promptError) setPromptError('');
                    }}
                    placeholder={promptState.placeholder}
                    className={`w-full rounded-sm px-3.5 py-3 text-[15px]/[1.5] bg-surface-light dark:bg-surface text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary border transition-colors duration-150 focus:outline-none ${
                      promptError
                        ? 'border-status-hold-light dark:border-status-hold'
                        : 'border-border-light dark:border-border focus:border-brand-400'
                    }`}
                  />
                )}
                {promptError && (
                  <p className="mt-1.5 text-[13px]/[1.4] text-status-hold-light dark:text-[#D17B84]">
                    {promptError}
                  </p>
                )}
              </div>
              <div className="mt-6 flex items-center justify-end gap-2">
                <Button variant="secondary" onClick={() => closePrompt(null)}>
                  {promptState.cancelLabel}
                </Button>
                <Button type="submit" variant="primary">
                  {promptState.confirmLabel}
                </Button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </FeedbackContext.Provider>
  );
};

export const useFeedback = () => {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback must be used inside <FeedbackProvider>');
  return ctx;
};
