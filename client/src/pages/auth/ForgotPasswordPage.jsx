import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { api } from '../../context/AuthContext';
import LogoIcon from '../../components/brand/LogoIcon';
import Button from '../../components/ui/Button';

const ForgotPasswordPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Enter your email address');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const { data } = await api.post('/auth/forgot-password', { email: email.trim() });
      setSuccess(data.message || 'Reset code sent to your email');
      setTimeout(() => navigate('/reset-password', { state: { email: email.trim() } }), 1200);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send reset code. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas-light dark:bg-canvas flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-2">
          <Link to="/" className="inline-flex items-center gap-2 mb-3">
            <LogoIcon size="md" />
            <span className="font-semibold text-[16px] tracking-tight text-ink-primary-light dark:text-ink-primary">
              TrustTrade BD
            </span>
          </Link>
          <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
            Reset password
          </h1>
          <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary">
            Enter your account email and we will send a 6-digit verification code.
          </p>
        </div>

        <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="forgot-email"
                className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
              >
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                autoFocus
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="you@example.com"
                className={`w-full rounded-sm px-3.5 py-2.5 text-[15px] bg-surface-light dark:bg-surface-raised border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none ${
                  error
                    ? 'border-status-hold-light dark:border-status-hold'
                    : 'border-border-light dark:border-border focus:border-brand-400'
                }`}
              />
            </div>

            {error && (
              <p
                role="alert"
                className="text-[13px] text-status-hold-light dark:text-[#D17B84] border border-status-hold-light dark:border-status-hold rounded-sm px-3.5 py-2.5"
              >
                {error}
              </p>
            )}

            {success && (
              <div className="flex items-center gap-2 border border-brand-light-500/40 dark:border-brand-500/40 rounded-sm px-3.5 py-2.5 text-[13px] text-ink-primary-light dark:text-ink-primary">
                <CheckCircle2
                  aria-hidden="true"
                  className="w-4 h-4 text-brand-light-500 dark:text-brand-400 shrink-0"
                  strokeWidth={1.5}
                />
                <span>{success}</span>
              </div>
            )}

            <Button type="submit" variant="primary" loading={loading} className="w-full py-2.5">
              {loading ? 'Sending code' : 'Send reset code'}
            </Button>
          </form>

          <p className="mt-5 pt-5 border-t border-border-hairline-light dark:border-border-hairline text-center text-[13px] text-ink-secondary-light dark:text-ink-secondary">
            Remember your password?{' '}
            <Link
              to="/login"
              className="text-brand-light-500 dark:text-brand-400 font-medium hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
