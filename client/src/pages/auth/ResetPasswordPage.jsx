import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { api } from '../../context/AuthContext';
import LogoIcon from '../../components/brand/LogoIcon';
import Button from '../../components/ui/Button';
import OtpInput from '../../components/ui/OtpInput';

const ResetPasswordPage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({
    email: location.state?.email || '',
    otp: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.email || form.otp.length < 6) {
      setError('Enter your email and the 6-digit reset code');
      return;
    }
    if (form.newPassword.length < 8) {
      setError('Password needs at least 8 characters');
      return;
    }
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(form.newPassword)) {
      setError('Include uppercase, lowercase, and at least one number');
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    setSuccess('');

    try {
      const { data } = await api.post('/auth/reset-password', {
        email: form.email,
        otp: form.otp,
        newPassword: form.newPassword,
      });
      setSuccess(data.message || 'Password updated. Redirecting to sign in.');
      setTimeout(() => navigate('/login'), 1800);
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid or expired reset code');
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
            Choose new password
          </h1>
          <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary">
            Enter the 6-digit code from your email and choose a new password.
          </p>
        </div>

        <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="reset-email"
                className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
              >
                Email address
              </label>
              <input
                id="reset-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
                readOnly={Boolean(location.state?.email)}
                className="w-full rounded-sm px-3.5 py-2.5 text-[15px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400 read-only:opacity-75"
              />
            </div>

            <div>
              <span className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-2">
                6-digit reset code
              </span>
              <OtpInput
                value={form.otp}
                onChange={(otp) => setForm({ ...form, otp })}
                disabled={loading || Boolean(success)}
              />
            </div>

            <div>
              <label
                htmlFor="reset-new-pw"
                className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
              >
                New password
              </label>
              <input
                id="reset-new-pw"
                type="password"
                autoComplete="new-password"
                value={form.newPassword}
                onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                placeholder="At least 8 characters"
                className="w-full rounded-sm px-3.5 py-2.5 text-[15px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400"
              />
            </div>

            <div>
              <label
                htmlFor="reset-confirm-pw"
                className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
              >
                Confirm new password
              </label>
              <input
                id="reset-confirm-pw"
                type="password"
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                placeholder="Repeat new password"
                className="w-full rounded-sm px-3.5 py-2.5 text-[15px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400"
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
              {loading ? 'Updating password' : 'Update password'}
            </Button>
          </form>

          <p className="mt-5 pt-5 border-t border-border-hairline-light dark:border-border-hairline text-center text-[13px] text-ink-secondary-light dark:text-ink-secondary">
            <Link
              to="/login"
              className="text-brand-light-500 dark:text-brand-400 font-medium hover:underline"
            >
              Back to sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
