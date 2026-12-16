import { useState } from 'react';
import { Star } from 'lucide-react';

const SIZES = {
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-6 h-6',
};

const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

const StarRating = ({ value = 0, onChange, size = 'md', readonly = false, showValue = false, count }) => {
  const [hovered, setHovered] = useState(0);
  const display = readonly ? value : hovered || value;
  const sizeClass = SIZES[size] || SIZES.md;

  if (readonly) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <div className="flex items-center gap-0.5" aria-label={`Rated ${value.toFixed(1)} out of 5`}>
          {[1, 2, 3, 4, 5].map((s) => (
            <Star
              key={s}
              aria-hidden="true"
              strokeWidth={1.5}
              className={`${sizeClass} ${
                display >= s
                  ? 'text-seal-light dark:text-seal fill-current'
                  : 'text-ink-tertiary-light dark:text-ink-tertiary'
              }`}
            />
          ))}
        </div>
        {showValue && value > 0 && (
          <span className="font-mono tabular-nums text-[13px] font-medium text-ink-primary-light dark:text-ink-primary">
            {value.toFixed(1)}
          </span>
        )}
        {count !== undefined && count > 0 && (
          <span className="font-mono tabular-nums text-[13px] text-ink-tertiary-light dark:text-ink-tertiary">
            ({count.toLocaleString('en-BD')})
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1" onMouseLeave={() => setHovered(0)} role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((s) => {
          const active = hovered >= s || value >= s;
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={value === s}
              aria-label={`${s} stars: ${LABELS[s]}`}
              onClick={() => onChange?.(s)}
              onMouseEnter={() => setHovered(s)}
              className={`p-0.5 rounded-sm transition-colors duration-150 ${
                active
                  ? 'text-seal-light dark:text-seal'
                  : 'text-ink-tertiary-light dark:text-ink-tertiary hover:text-ink-secondary-light dark:hover:text-ink-secondary'
              }`}
            >
              <Star aria-hidden="true" strokeWidth={1.5} className={`${sizeClass} ${active ? 'fill-current' : ''}`} />
            </button>
          );
        })}
      </div>
      {(hovered > 0 || value > 0) && (
        <p className="text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary">
          {LABELS[hovered || value]}
        </p>
      )}
    </div>
  );
};

export default StarRating;
