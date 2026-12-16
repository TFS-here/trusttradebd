import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminApi } from '../../api/adminApi';
import LogoIcon from '../../components/brand/LogoIcon';
import Button from '../../components/ui/Button';

const AdminLogin = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) {
      setError('Enter both admin email and password');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { data } = await adminApi.login(form);
      localStorage.setItem('tt_admin_token', data.token);
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas-light dark:bg-canvas flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-6">
        <div className="flex items-center gap-2.5">
          <LogoIcon size="md" />
          <div>
            <h1 className="text-[18px]/[1.3] font-semibold text-ink-primary-light dark:text-ink-primary">
              Admin sign in
            </h1>
            <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
              TrustTrade BD
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-login-email"
              className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
            >
              Email
            </label>
            <input
              id="admin-login-email"
              type="email"
              autoFocus
              autoComplete="email"
              placeholder="admin@trusttrade.bd"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="w-full rounded-sm px-3.5 py-2.5 text-[15px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400"
            />
          </div>

          <div>
            <label
              htmlFor="admin-login-password"
              className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
            >
              Password
            </label>
            <input
              id="admin-login-password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter password"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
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

          <Button type="submit" variant="primary" loading={loading} className="w-full py-2.5">
            {loading ? 'Signing in' : 'Sign in'}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default AdminLogin;
