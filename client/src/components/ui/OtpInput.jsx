import { useRef } from 'react';

/**
 * 6-digit OTP input: six separate 48x56px mono boxes, sm (4px) radius,
 * auto-advance and paste support, no decorative dividers between boxes.
 */
const OtpInput = ({ value = '', onChange, disabled = false }) => {
  const inputRefs = useRef([]);
  const digits = value.split('');

  const handleKeyDown = (e, idx) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (digits[idx]) {
        const next = [...Array(6)].map((_, i) => digits[i] || '');
        next[idx] = '';
        onChange(next.join(''));
      } else if (idx > 0) {
        inputRefs.current[idx - 1]?.focus();
        const next = [...Array(6)].map((_, i) => digits[i] || '');
        next[idx - 1] = '';
        onChange(next.join(''));
      }
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleChange = (e, idx) => {
    const val = e.target.value.replace(/\D/g, '').slice(-1);
    const next = [...Array(6)].map((_, i) => digits[i] || '');
    next[idx] = val;
    onChange(next.join(''));
    if (val && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    onChange(pasted);
    const focusIdx = Math.min(pasted.length, 5);
    inputRefs.current[focusIdx]?.focus();
  };

  return (
    <div className="flex gap-2 sm:gap-2.5 justify-center">
      {[...Array(6)].map((_, idx) => {
        const hasDigit = Boolean(digits[idx]);
        return (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            aria-label={`Verification digit ${idx + 1}`}
            maxLength={1}
            value={digits[idx] || ''}
            disabled={disabled}
            onChange={(e) => handleChange(e, idx)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            onPaste={handlePaste}
            onFocus={(e) => e.target.select()}
            className={`w-12 h-14 text-center font-mono tabular-nums text-[22px] font-semibold rounded-sm border transition-colors duration-150 focus:outline-none bg-surface-light dark:bg-surface-raised text-ink-primary-light dark:text-ink-primary caret-brand-400 ${
              hasDigit
                ? 'border-brand-light-500 dark:border-brand-500'
                : 'border-border-light dark:border-border focus:border-brand-400'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
          />
        );
      })}
    </div>
  );
};

export default OtpInput;
