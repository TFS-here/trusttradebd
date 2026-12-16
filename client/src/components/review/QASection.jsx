import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { CornerDownRight, HelpCircle, X } from 'lucide-react';
import { qaApi } from '../../api/qaApi';
import { useAuth } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import Button from '../ui/Button';
import Badge from '../ui/Badge';

const AskInput = ({ onSubmit, loading }) => {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const MAX = 500;

  const handle = async (e) => {
    e.preventDefault();
    if (text.trim().length < 5) {
      setError('Question must be at least 5 characters');
      return;
    }
    setError('');
    const ok = await onSubmit(text.trim());
    if (ok) setText('');
  };

  return (
    <form onSubmit={handle} className="space-y-2.5">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, MAX))}
        placeholder="Ask about product specs, condition, or delivery"
        rows={3}
        className="w-full rounded-sm px-3.5 py-2.5 text-[14px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400 resize-none"
      />
      <div className="flex items-center justify-between gap-3">
        <div>
          {error ? (
            <p className="text-[13px] text-status-hold-light dark:text-[#D17B84]">{error}</p>
          ) : (
            <p className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
              {MAX - text.length} left
            </p>
          )}
        </div>
        <Button type="submit" variant="primary" size="sm" loading={loading} disabled={text.trim().length < 5}>
          Post question
        </Button>
      </div>
    </form>
  );
};

const AnswerInput = ({ questionId, existing, onAnswered, onCancel }) => {
  const [text, setText] = useState(existing || '');
  const [loading, setLoad] = useState(false);
  const [error, setError] = useState('');

  const handle = async (e) => {
    e.preventDefault();
    if (text.trim().length < 2) {
      setError('Answer cannot be empty');
      return;
    }
    setLoad(true);
    setError('');
    try {
      const { data } = await qaApi.answer(questionId, text.trim());
      onAnswered(data.data.question);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to post answer');
    } finally {
      setLoad(false);
    }
  };

  return (
    <form
      onSubmit={handle}
      className="mt-3 ml-9 pl-4 border-l-2 border-border-light dark:border-border space-y-2.5"
    >
      <textarea
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 1000))}
        placeholder="Write your answer"
        rows={3}
        className="w-full rounded-sm px-3.5 py-2.5 text-[14px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400 resize-none"
      />
      {error && <p className="text-[13px] text-status-hold-light dark:text-[#D17B84]">{error}</p>}
      <div className="flex gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm" loading={loading}>
          {existing ? 'Update answer' : 'Post answer'}
        </Button>
      </div>
    </form>
  );
};

const QuestionRow = ({ q, isSeller, currentUserId, onUpdate, onDelete }) => {
  const [answerOpen, setAnswerOpen] = useState(false);
  const hasAnswer = Boolean(q.answer?.text);
  const isMyQ = q.askedBy?._id === currentUserId || q.askedBy === currentUserId;

  return (
    <div className="py-4">
      <div className="flex items-start gap-3">
        <div className="w-6 h-6 rounded-sm border border-border-hairline-light dark:border-border-hairline flex items-center justify-center shrink-0 mt-0.5">
          <HelpCircle
            aria-hidden="true"
            strokeWidth={1.5}
            className="w-3.5 h-3.5 text-ink-secondary-light dark:text-ink-secondary"
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <span className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary">
                {q.askedBy?.name || q.askerName || 'Buyer'}
              </span>
              <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                {new Date(q.createdAt).toLocaleDateString('en-BD', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </div>
            {(isMyQ || isSeller) && (
              <button
                type="button"
                onClick={() => onDelete(q._id)}
                aria-label="Delete question"
                className="p-1 -mr-1 rounded-sm text-ink-tertiary-light dark:text-ink-tertiary hover:text-status-hold-light dark:hover:text-[#D17B84] transition-colors duration-150 shrink-0"
              >
                <X aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
              </button>
            )}
          </div>
          <p className="text-[15px]/[1.6] text-ink-primary-light dark:text-ink-primary mt-1">
            {q.question}
          </p>
        </div>
      </div>

      {hasAnswer && (
        <div className="mt-3 ml-9 pl-4 border-l-2 border-brand-light-500/40 dark:border-brand-500/40 space-y-1.5">
          <div className="flex items-center gap-2.5">
            <Badge variant="brand">Seller answer</Badge>
            <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
              {new Date(q.answer.answeredAt).toLocaleDateString('en-BD', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>
          <p className="text-[14px]/[1.5] text-ink-secondary-light dark:text-ink-secondary">
            {q.answer.text}
          </p>
          {isSeller && (
            <Button variant="ghost" size="sm" onClick={() => setAnswerOpen((v) => !v)} className="px-0 py-1">
              Edit answer
            </Button>
          )}
        </div>
      )}

      {isSeller && !hasAnswer && !answerOpen && (
        <div className="mt-2 ml-9">
          <Button variant="ghost" size="sm" onClick={() => setAnswerOpen(true)} className="px-2 py-1">
            <CornerDownRight aria-hidden="true" className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Answer</span>
          </Button>
        </div>
      )}

      {answerOpen && (
        <AnswerInput
          questionId={q._id}
          existing={q.answer?.text}
          onAnswered={(updated) => {
            onUpdate(updated);
            setAnswerOpen(false);
          }}
          onCancel={() => setAnswerOpen(false)}
        />
      )}

      {!hasAnswer && !isSeller && (
        <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary mt-2 ml-9">
          Awaiting seller reply
        </p>
      )}
    </div>
  );
};

const QASection = ({ productId, sellerId }) => {
  const { user } = useAuth();
  const { toast } = useFeedback();
  const isSeller = Boolean(user && (user._id === sellerId || user.id === sellerId));
  const [questions, setQuestions] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [asking, setAsking] = useState(false);
  const [showAsk, setShowAsk] = useState(false);
  const [page, setPage] = useState(1);

  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await qaApi.getForProduct(productId, { page, limit: 10 });
      setQuestions(data.data.questions);
      setPagination(data.data.pagination);
    } finally {
      setLoading(false);
    }
  }, [productId, page]);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  const handleAsk = async (text) => {
    setAsking(true);
    try {
      const { data } = await qaApi.ask(productId, text);
      setQuestions((p) => [data.data.question, ...p]);
      setShowAsk(false);
      toast.success('Question posted');
      return true;
    } catch {
      toast.error('Failed to post question');
      return false;
    } finally {
      setAsking(false);
    }
  };

  const handleUpdate = (updated) => setQuestions((p) => p.map((q) => (q._id === updated._id ? updated : q)));

  const handleDelete = async (id) => {
    try {
      await qaApi.delete(id);
      setQuestions((p) => p.filter((q) => q._id !== id));
    } catch {
      toast.error('Could not delete question');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-[24px]/[1.3] font-semibold text-ink-primary-light dark:text-ink-primary">
            Questions and answers
          </h2>
          {pagination?.total > 0 && (
            <span className="font-mono tabular-nums text-[13px] text-ink-tertiary-light dark:text-ink-tertiary">
              ({pagination.total})
            </span>
          )}
        </div>
        {user && !isSeller && (
          <Button
            variant={showAsk ? 'secondary' : 'primary'}
            size="sm"
            onClick={() => setShowAsk((v) => !v)}
          >
            {showAsk ? 'Cancel' : 'Ask question'}
          </Button>
        )}
      </div>

      {showAsk && (
        <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-4">
          <p className="text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary mb-3">
            Your question will be answered by the seller
          </p>
          <AskInput onSubmit={handleAsk} loading={asking} />
        </div>
      )}

      {!user && (
        <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary">
          <Link
            to="/login"
            className="text-brand-light-500 dark:text-brand-400 font-medium hover:underline"
          >
            Sign in
          </Link>{' '}
          to ask a question about this product
        </p>
      )}

      {/* Level 0 Ledger Rows */}
      <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
        {loading ? (
          <div className="py-6 space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="space-y-2 py-2">
                <div className="h-4 w-32 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
                <div className="h-8 w-full rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
              </div>
            ))}
          </div>
        ) : questions.length === 0 ? (
          <div className="py-8 text-center text-[14px] text-ink-secondary-light dark:text-ink-secondary">
            No questions asked yet
          </div>
        ) : (
          questions.map((q) => (
            <QuestionRow
              key={q._id}
              q={q}
              isSeller={isSeller}
              currentUserId={user?._id || user?.id}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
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

export default QASection;
