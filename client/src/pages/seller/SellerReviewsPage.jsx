import { useState, useEffect } from 'react';
import { CheckCircle2, CornerDownRight, HelpCircle, Star } from 'lucide-react';
import { reviewApi } from '../../api/reviewApi';
import { qaApi } from '../../api/qaApi';
import { useAuth } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import StarRating from '../../components/review/StarRating';
import Button from '../../components/ui/Button';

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
        className="w-9 h-9 rounded-md object-cover border border-border-hairline-light dark:border-border-hairline shrink-0"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="w-9 h-9 rounded-md bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-[12px] font-semibold text-ink-primary-light dark:text-ink-primary flex items-center justify-center shrink-0"
    >
      {getInitials(reviewer?.name)}
    </span>
  );
};

const PendingQA = () => {
  const { toast } = useFeedback();
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState({});
  const [posting, setPosting] = useState({});
  const [errors, setErrors] = useState({});

  useEffect(() => {
    qaApi
      .getPendingForSeller()
      .then(({ data }) => setQuestions(data.data.questions))
      .finally(() => setLoading(false));
  }, []);

  const handleAnswer = async (qId) => {
    const text = answers[qId] || '';
    if (!text.trim()) {
      setErrors((p) => ({ ...p, [qId]: 'Enter an answer before posting' }));
      return;
    }
    setPosting((p) => ({ ...p, [qId]: true }));
    setErrors((p) => ({ ...p, [qId]: '' }));
    try {
      await qaApi.answer(qId, text.trim());
      setQuestions((p) => p.filter((q) => q._id !== qId));
      toast.success('Answer published');
    } catch (err) {
      setErrors((p) => ({ ...p, [qId]: err.response?.data?.message || 'Failed to post answer' }));
    } finally {
      setPosting((p) => ({ ...p, [qId]: false }));
    }
  };

  if (loading) {
    return (
      <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
        {[1, 2, 3].map((i) => (
          <div key={i} className="py-5 space-y-2">
            <div className="h-4 w-48 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
            <div className="h-12 w-full rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
          </div>
        ))}
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="py-16 text-center border border-border-hairline-light dark:border-border-hairline rounded-md bg-surface-light dark:bg-surface space-y-3">
        <div className="w-10 h-10 rounded-md border border-border-light dark:border-border mx-auto flex items-center justify-center">
          <CheckCircle2
            aria-hidden="true"
            strokeWidth={1.5}
            className="w-5 h-5 text-brand-light-500 dark:text-brand-400"
          />
        </div>
        <div>
          <p className="text-[15px] font-medium text-ink-primary-light dark:text-ink-primary">
            All questions answered
          </p>
          <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary mt-1">
            New buyer questions will appear here when posted
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
      {questions.map((q) => (
        <div key={q._id} className="py-5 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-7 h-7 rounded-sm border border-border-hairline-light dark:border-border-hairline flex items-center justify-center shrink-0 mt-0.5">
              <HelpCircle
                aria-hidden="true"
                strokeWidth={1.5}
                className="w-4 h-4 text-ink-secondary-light dark:text-ink-secondary"
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary">
                  {q.askedBy?.name || 'Buyer'}
                </span>
                <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                  {new Date(q.createdAt).toLocaleDateString('en-BD', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
              <p className="text-[15px]/[1.6] text-ink-primary-light dark:text-ink-primary mt-1">
                {q.question}
              </p>
              {q.product && (
                <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary mt-1 truncate">
                  Product: {q.product.title}
                </p>
              )}
            </div>
          </div>

          <div className="ml-10 space-y-2.5">
            <textarea
              value={answers[q._id] || ''}
              onChange={(e) => setAnswers((p) => ({ ...p, [q._id]: e.target.value }))}
              placeholder="Write your answer"
              rows={2}
              className="w-full rounded-sm px-3.5 py-2.5 text-[14px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400 resize-none"
            />
            {errors[q._id] && (
              <p className="text-[13px] text-status-hold-light dark:text-[#D17B84]">{errors[q._id]}</p>
            )}
            <Button
              variant="primary"
              size="sm"
              loading={posting[q._id]}
              onClick={() => handleAnswer(q._id)}
            >
              Post answer
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
};

const ReviewsPanel = ({ user }) => {
  const { toast } = useFeedback();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [replyOpen, setReplyOpen] = useState({});
  const [replyText, setReplyText] = useState({});
  const [replyLoad, setReplyLoad] = useState({});
  const [replyErrs, setReplyErrs] = useState({});

  useEffect(() => {
    if (!user?._id) return;
    reviewApi
      .getForSeller(user._id, { limit: 20 })
      .then(({ data }) => setReviews(data.data.reviews))
      .finally(() => setLoading(false));
  }, [user]);

  const handleReply = async (reviewId) => {
    const text = replyText[reviewId] || '';
    if (!text.trim()) {
      setReplyErrs((p) => ({ ...p, [reviewId]: 'Reply cannot be empty' }));
      return;
    }
    setReplyLoad((p) => ({ ...p, [reviewId]: true }));
    setReplyErrs((p) => ({ ...p, [reviewId]: '' }));
    try {
      const { data } = await reviewApi.reply(reviewId, text.trim());
      setReviews((p) =>
        p.map((r) => (r._id === reviewId ? { ...r, sellerReply: data.data.review.sellerReply } : r))
      );
      setReplyOpen((p) => ({ ...p, [reviewId]: false }));
      toast.success('Reply saved');
    } catch (err) {
      setReplyErrs((p) => ({ ...p, [reviewId]: err.response?.data?.message || 'Failed to save reply' }));
    } finally {
      setReplyLoad((p) => ({ ...p, [reviewId]: false }));
    }
  };

  if (loading) {
    return (
      <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
        {[1, 2, 3].map((i) => (
          <div key={i} className="py-5 space-y-2">
            <div className="h-4 w-44 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
            <div className="h-12 w-full rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
          </div>
        ))}
      </div>
    );
  }

  if (reviews.length === 0) {
    return (
      <div className="py-16 text-center border border-border-hairline-light dark:border-border-hairline rounded-md bg-surface-light dark:bg-surface space-y-3">
        <div className="w-10 h-10 rounded-md border border-border-light dark:border-border mx-auto flex items-center justify-center">
          <Star
            aria-hidden="true"
            strokeWidth={1.5}
            className="w-5 h-5 text-ink-tertiary-light dark:text-ink-tertiary"
          />
        </div>
        <div>
          <p className="text-[15px] font-medium text-ink-primary-light dark:text-ink-primary">
            No reviews yet
          </p>
          <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary mt-1">
            Customer reviews will appear here after orders are delivered
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
      {reviews.map((review) => (
        <div key={review._id} className="py-5 space-y-3">
          <div className="flex items-start gap-3">
            <ReviewerAvatar reviewer={review.reviewer} />
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary">
                    {review.reviewer?.name || 'Buyer'}
                  </p>
                  <p className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                    {new Date(review.createdAt).toLocaleDateString('en-BD', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                </div>
                <StarRating value={review.rating} readonly size="sm" />
              </div>

              <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary mt-2">
                {review.comment}
              </p>

              {review.product && (
                <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary mt-1 truncate">
                  Product: {review.product.title}
                </p>
              )}
            </div>
          </div>

          {review.sellerReply?.comment && (
            <div className="ml-12 pl-4 border-l-2 border-brand-light-500/40 dark:border-brand-500/40 space-y-1">
              <p className="text-[12px] font-semibold text-brand-light-500 dark:text-brand-400">
                Your reply
              </p>
              <p className="text-[14px]/[1.5] text-ink-secondary-light dark:text-ink-secondary">
                {review.sellerReply.comment}
              </p>
              <Button
                variant="ghost"
                size="sm"
                className="px-0 py-1"
                onClick={() => setReplyOpen((p) => ({ ...p, [review._id]: !p[review._id] }))}
              >
                Edit reply
              </Button>
            </div>
          )}

          {!review.sellerReply?.comment && !replyOpen[review._id] && (
            <div className="ml-12">
              <Button
                variant="ghost"
                size="sm"
                className="px-2 py-1"
                onClick={() => setReplyOpen((p) => ({ ...p, [review._id]: true }))}
              >
                <CornerDownRight aria-hidden="true" className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Reply</span>
              </Button>
            </div>
          )}

          {replyOpen[review._id] && (
            <div className="ml-12 pl-4 border-l-2 border-border-light dark:border-border space-y-2.5">
              <textarea
                autoFocus
                value={replyText[review._id] ?? review.sellerReply?.comment ?? ''}
                onChange={(e) => setReplyText((p) => ({ ...p, [review._id]: e.target.value }))}
                placeholder="Write a helpful seller reply"
                rows={3}
                className="w-full rounded-sm px-3.5 py-2.5 text-[14px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400 resize-none"
              />
              {replyErrs[review._id] && (
                <p className="text-[13px] text-status-hold-light dark:text-[#D17B84]">
                  {replyErrs[review._id]}
                </p>
              )}
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setReplyOpen((p) => ({ ...p, [review._id]: false }))}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  loading={replyLoad[review._id]}
                  onClick={() => handleReply(review._id)}
                >
                  {review.sellerReply?.comment ? 'Update reply' : 'Post reply'}
                </Button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

const SellerReviewsPage = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('reviews');

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
          Reviews and Q&A
        </h1>
        <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary mt-1">
          Respond to customer reviews and answer product questions
        </p>
      </div>

      {/* Plain underline tabs */}
      <div
        role="tablist"
        aria-label="Reviews and questions sections"
        className="flex items-center gap-6 border-b border-border-hairline-light dark:border-border-hairline"
      >
        {[
          { key: 'reviews', label: 'Reviews' },
          { key: 'qa', label: 'Pending questions' },
        ].map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`relative py-3 text-[14px] font-medium transition-colors duration-150 ${
                active
                  ? 'text-ink-primary-light dark:text-ink-primary'
                  : 'text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary'
              }`}
            >
              <span>{tab.label}</span>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand-light-500 dark:bg-brand-500"
                />
              )}
            </button>
          );
        })}
      </div>

      {activeTab === 'reviews' ? <ReviewsPanel user={user} /> : <PendingQA />}
    </div>
  );
};

export default SellerReviewsPage;
