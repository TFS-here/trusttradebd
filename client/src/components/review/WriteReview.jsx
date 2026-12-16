import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Info, X } from 'lucide-react';
import { reviewApi } from '../../api/reviewApi';
import { useAuth } from '../../context/AuthContext';
import StarRating from './StarRating';
import Button from '../ui/Button';

const WriteReview = ({ orderId, productId, onSubmitted }) => {
  const { user } = useAuth();
  const [resolvedOrderId, setResolvedOrderId] = useState(orderId || null);
  const [eligibility, setEligibility] = useState(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [open, setOpen] = useState(Boolean(orderId));

  useEffect(() => {
    if (!user || user.role !== 'buyer') {
      setEligibility({ eligible: false, reason: 'login' });
      return;
    }
    if (orderId) {
      reviewApi
        .checkEligibility(orderId)
        .then(({ data }) => setEligibility(data.data))
        .catch(() => setEligibility({ eligible: false, reason: 'error' }));
    } else if (productId) {
      reviewApi
        .canReview(productId)
        .then(({ data }) => {
          if (data.data.canReview) {
            setResolvedOrderId(data.data.orderId);
            setEligibility({ eligible: true });
          } else {
            setEligibility({ eligible: false, reason: data.data.reason });
          }
        })
        .catch(() => setEligibility({ eligible: false, reason: 'error' }));
    }
  }, [orderId, productId, user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (rating === 0) {
      setError('Select a star rating before publishing');
      return;
    }
    if (comment.trim().length < 10) {
      setError('Review must be at least 10 characters');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { data } = await reviewApi.create({
        orderId: resolvedOrderId,
        rating,
        comment: comment.trim(),
      });
      setSubmitted(true);
      onSubmitted?.(data.data.review);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to publish review');
    } finally {
      setLoading(false);
    }
  };

  if (eligibility === null) return null;

  if (eligibility.reason === 'login' && productId) {
    return (
      <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary">
        <Link to="/login" className="text-brand-light-500 dark:text-brand-400 font-medium hover:underline">
          Sign in
        </Link>{' '}
        to write a verified purchase review
      </p>
    );
  }

  if (!eligibility.eligible && orderId) return null;

  if (!eligibility.eligible && productId) {
    return (
      <div className="flex items-start gap-2.5 border border-border-hairline-light dark:border-border-hairline rounded-md px-4 py-3 bg-surface-light dark:bg-surface">
        <Info
          aria-hidden="true"
          strokeWidth={1.5}
          className="w-4 h-4 text-ink-tertiary-light dark:text-ink-tertiary shrink-0 mt-0.5"
        />
        <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary">
          Verified purchase required — buyers who have received this item can leave a review
        </p>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="flex items-center gap-2.5 border border-brand-light-500/40 dark:border-brand-500/40 rounded-md px-4 py-3 bg-surface-light dark:bg-surface">
        <CheckCircle2
          aria-hidden="true"
          strokeWidth={1.5}
          className="w-4 h-4 text-brand-light-500 dark:text-brand-500 shrink-0"
        />
        <p className="text-[14px] font-medium text-ink-primary-light dark:text-ink-primary">
          Your review has been published
        </p>
      </div>
    );
  }

  const MAX = 1000;

  if (productId && !open) {
    return (
      <div>
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          Write review
        </Button>
      </div>
    );
  }

  return (
    <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
            Write a review
          </h3>
          <p className="text-[12px] text-brand-light-500 dark:text-brand-400 font-medium mt-0.5">
            Verified purchase
          </p>
        </div>
        {productId && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close review form"
            className="p-1 rounded-sm text-ink-tertiary-light dark:text-ink-tertiary hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150"
          >
            <X aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <span className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-2">
            Rating
          </span>
          <StarRating value={rating} onChange={setRating} size="lg" />
        </div>

        <div>
          <label
            htmlFor="review-comment"
            className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
          >
            Review
          </label>
          <textarea
            id="review-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value.slice(0, MAX))}
            placeholder="Share product quality, accuracy to listing, and delivery condition"
            rows={4}
            className={`w-full rounded-sm px-3.5 py-2.5 text-[15px]/[1.5] bg-surface-light dark:bg-surface-raised border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none resize-none ${
              error
                ? 'border-status-hold-light dark:border-status-hold'
                : 'border-border-light dark:border-border focus:border-brand-400'
            }`}
          />
          <div className="flex justify-between mt-1.5">
            <span className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
              Minimum 10 characters
            </span>
            <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
              {MAX - comment.length} left
            </span>
          </div>
        </div>

        {error && (
          <p className="text-[13px] text-status-hold-light dark:text-[#D17B84] border-l-2 border-status-hold-light dark:border-status-hold pl-2.5">
            {error}
          </p>
        )}

        <Button type="submit" variant="primary" loading={loading} disabled={rating === 0} className="w-full">
          Publish review
        </Button>
      </form>
    </div>
  );
};

export default WriteReview;
