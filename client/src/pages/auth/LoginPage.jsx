import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import LogoIcon from '../../components/brand/LogoIcon';
import Button from '../../components/ui/Button';

const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname;

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [unverified, setUnverified] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) {
      setError('Enter both email and password');
      return;
    }
    setLoading(true);
    setError('');
    setUnverified(false);
    try {
      const user = await login(form.email, form.password);
      const roleHome = { buyer: '/', seller: '/seller/products', admin: '/admin/dashboard' };
      navigate(from || roleHome[user.role] || '/', { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message || 'Invalid email or password';
      if (
        msg.toLowerCase().includes('not verified') ||
        msg.toLowerCase().includes('verify your email')
      ) {
        setUnverified(true);
      }
      setError(msg);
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
            Sign in
          </h1>
          <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary">
            Access your marketplace wallet and escrow orders
          </p>
        </div>

        <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
              >
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                autoComplete="email"
                autoFocus
                className="w-full rounded-sm px-3.5 py-2.5 text-[15px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="login-password"
                  className="text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary"
                >
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-[13px] font-medium text-brand-light-500 dark:text-brand-400 hover:underline"
                >
                  Forgot password
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                placeholder="Enter password"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                autoComplete="current-password"
                className="w-full rounded-sm px-3.5 py-2.5 text-[15px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400"
              />
            </div>

            {error && (
              <div
                role="alert"
                className={`border rounded-sm px-3.5 py-2.5 text-[13px] ${
                  unverified
                    ? 'border-seal-light dark:border-seal text-ink-primary-light dark:text-ink-primary'
                    : 'border-status-hold-light dark:border-status-hold text-status-hold-light dark:text-[#D17B84]'
                }`}
              >
                {unverified ? (
                  <span className="flex items-start gap-2">
                    <Mail aria-hidden="true" className="w-4 h-4 shrink-0 mt-0.5 text-seal-light dark:text-seal" strokeWidth={1.5} />
                    <span>
                      Your email is not verified yet.{' '}
                      <Link
                        to="/register"
                        className="underline underline-offset-2 font-medium text-brand-light-500 dark:text-brand-400"
                      >
                        Complete verification
                      </Link>
                    </span>
                  </span>
                ) : (
                  error
                )}
              </div>
            )}

            <Button type="submit" variant="primary" loading={loading} className="w-full py-2.5">
              {loading ? 'Signing in' : 'Sign in'}
            </Button>
          </form>

          <p className="mt-5 pt-5 border-t border-border-hairline-light dark:border-border-hairline text-center text-[13px] text-ink-secondary-light dark:text-ink-secondary">
            New to TrustTrade BD?{' '}
            <Link
              to="/register"
              className="text-brand-light-500 dark:text-brand-400 font-medium hover:underline"
            >
              Create account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
