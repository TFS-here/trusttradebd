import { useState, useEffect, useCallback } from 'react';
import { CornerDownRight, Star, X } from 'lucide-react';
import { reviewApi } from '../../api/reviewApi';
import { useAuth } from '../../context/AuthContext';
import StarRating from './StarRating';
import Button from '../ui/Button';
import Badge from '../ui/Badge';

const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const ReviewerAvatar = ({ reviewer }) => {
  const [failed, setFailed] = useState(false);

  if (reviewer?.avatar && !failed) {
    return (
      <img
        src={reviewer.avatar}
        alt={reviewer.name || 'Reviewer'}
        onError={() => setFailed(true)}
        className="w-8 h-8 rounded-md object-cover border border-border-hairline-light dark:border-border-hairline shrink-0"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="w-8 h-8 rounded-md bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-[12px] font-semibold text-ink-primary-light dark:text-ink-primary flex items-center justify-center shrink-0"
    >
      {getInitials(reviewer?.name)}
    </span>
  );
};

const BreakdownBar = ({ star, count, total, active, onClick }) => {
  const pct = total > 0 ? (count / total) * 100 : 0;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 text-left transition-opacity duration-150 ${
        active === false ? 'opacity-40' : ''
      }`}
    >
      <span className="font-mono tabular-nums text-[12px] text-ink-secondary-light dark:text-ink-secondary w-3 shrink-0">
        {star}
      </span>
      <Star aria-hidden="true" strokeWidth={1.5} className="w-3.5 h-3.5 text-seal-light dark:text-seal fill-current shrink-0" />
      <div className="flex-1 bg-border-hairline-light dark:bg-border-hairline rounded-sm h-1.5 overflow-hidden">
        <div className="h-full bg-seal-light dark:bg-seal rounded-sm" style={{ width: `${pct}%` }} />
      </div>
      <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary w-7 text-right shrink-0">
        {count}
      </span>
    </button>
  );
};

const ReviewRow = ({ review, isSeller, onReplySubmitted }) => {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState(review.sellerReply?.comment || '');
  const [replyLoading, setLoading] = useState(false);
  const [replyError, setError] = useState('');
  const hasReply = Boolean(review.sellerReply?.comment);

  const handleReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim()) {
      setError('Reply cannot be empty');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { data } = await reviewApi.reply(review._id, replyText.trim());
      onReplySubmitted?.(review._id, data.data.review.sellerReply);
      setReplyOpen(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to post reply');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-5">
      <div className="flex items-start justify-between gap-4 mb-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <ReviewerAvatar reviewer={review.reviewer} />
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary truncate">
              {review.reviewer?.name || 'Verified buyer'}
            </p>
            <p className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
              {new Date(review.createdAt).toLocaleDateString('en-BD', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </p>
          </div>
        </div>
        <StarRating value={review.rating} readonly size="sm" />
      </div>

      <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary pl-11">
        {review.comment}
      </p>

      {hasReply && (
        <div className="mt-3 ml-11 pl-4 border-l-2 border-brand-light-500/40 dark:border-brand-500/40 space-y-1.5">
          <div className="flex items-center gap-2.5">
            <Badge variant="brand">Seller</Badge>
            <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
              {new Date(review.sellerReply.repliedAt).toLocaleDateString('en-BD', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>
          <p className="text-[14px]/[1.5] text-ink-secondary-light dark:text-ink-secondary">
            {review.sellerReply.comment}
          </p>
          {isSeller && (
            <Button variant="ghost" size="sm" onClick={() => setReplyOpen((v) => !v)} className="px-0 py-1">
              Edit reply
            </Button>
          )}
        </div>
      )}

      {isSeller && !hasReply && !replyOpen && (
        <div className="mt-2.5 pl-11">
          <Button variant="ghost" size="sm" onClick={() => setReplyOpen(true)} className="px-2 py-1">
            <CornerDownRight aria-hidden="true" className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Reply</span>
          </Button>
        </div>
      )}

      {replyOpen && (
        <form onSubmit={handleReply} className="mt-3 ml-11 pl-4 border-l-2 border-border-light dark:border-border space-y-2.5">
          <textarea
            autoFocus
            value={replyText}
            onChange={(e) => setReplyText(e.target.value.slice(0, 500))}
            placeholder="Write a helpful seller reply"
            rows={3}
            className="w-full rounded-sm px-3.5 py-2.5 text-[14px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400 resize-none"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
              {500 - replyText.length} left
            </span>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setReplyOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={replyLoading}>
                {hasReply ? 'Update reply' : 'Post reply'}
              </Button>
            </div>
          </div>
          {replyError && (
            <p className="text-[13px] text-status-hold-light dark:text-[#D17B84]">{replyError}</p>
          )}
        </form>
      )}
    </div>
  );
};

const ReviewSection = ({ productId, avgRating = 0, reviewCount = 0, sellerId }) => {
  const { user } = useAuth();
  const isSeller = Boolean(user && (user._id === sellerId || user.id === sellerId));
  const [reviews, setReviews] = useState([]);
  const [breakdown, setBreakdown] = useState({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 });
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState('newest');
  const [starFilter, setStarFilter] = useState('');
  const [page, setPage] = useState(1);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 8, sort };
      if (starFilter) params.stars = starFilter;
      const { data } = await reviewApi.getForProduct(productId, params);
      setReviews(data.data.reviews);
      setBreakdown(data.data.ratingBreakdown);
      setPagination(data.data.pagination);
    } finally {
      setLoading(false);
    }
  }, [productId, page, sort, starFilter]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleReplySubmitted = (reviewId, newReply) => {
    setReviews((p) => p.map((r) => (r._id === reviewId ? { ...r, sellerReply: newReply } : r)));
  };

  if (reviewCount === 0) {
    return (
      <div className="py-8 border-y border-border-hairline-light dark:border-border-hairline text-center">
        <p className="text-[14px] text-ink-secondary-light dark:text-ink-secondary">
          No customer reviews yet
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-center py-2">
        <div className="shrink-0">
          <p className="font-mono tabular-nums text-[44px]/[1.1] font-semibold tracking-[-0.02em] text-ink-primary-light dark:text-ink-primary">
            {avgRating.toFixed(1)}
          </p>
          <div className="mt-2">
            <StarRating value={avgRating} readonly size="sm" />
          </div>
          <p className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary mt-1">
            {reviewCount.toLocaleString('en-BD')} review{reviewCount !== 1 ? 's' : ''}
          </p>
        </div>

        <div className="flex-1 w-full max-w-md space-y-2">
          {[5, 4, 3, 2, 1].map((star) => (
            <BreakdownBar
              key={star}
              star={star}
              count={breakdown[star] || 0}
              total={reviewCount}
              active={!starFilter || starFilter === String(star)}
              onClick={() => {
                setStarFilter(starFilter === String(star) ? '' : String(star));
                setPage(1);
              }}
            />
          ))}
        </div>
      </div>

      {/* Controls row */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          {starFilter && (
            <button
              type="button"
              onClick={() => {
                setStarFilter('');
                setPage(1);
              }}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium px-2.5 py-1 rounded-sm border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary hover:bg-surface-light dark:hover:bg-surface-raised transition-colors duration-150"
            >
              <span className="font-mono tabular-nums">{starFilter} star only</span>
              <X aria-hidden="true" className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          )}
        </div>

        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
          aria-label="Sort reviews"
          className="rounded-sm px-3 py-1.5 text-[13px] font-medium bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary focus:outline-none focus:border-brand-400"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="highest">Highest rated</option>
          <option value="lowest">Lowest rated</option>
        </select>
      </div>

      {/* Level 0 Ledger Rows */}
      <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
        {loading ? (
          <div className="py-6 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="space-y-2 py-2">
                <div className="h-4 w-36 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
                <div className="h-10 w-full rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
              </div>
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="py-10 text-center text-[14px] text-ink-secondary-light dark:text-ink-secondary">
            No reviews match this rating filter
          </div>
        ) : (
          reviews.map((review) => (
            <ReviewRow
              key={review._id}
              review={review}
              isSeller={isSeller}
              onReplySubmitted={handleReplySubmitted}
            />
          ))
        )}
      </div>

      {pagination && pagination.pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={!pagination.hasPrev}
          >
            Previous
          </Button>
          <span className="font-mono tabular-nums text-[13px] text-ink-secondary-light dark:text-ink-secondary">
            Page {pagination.page} of {pagination.pages}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
            disabled={!pagination.hasNext}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
};

export default ReviewSection;
