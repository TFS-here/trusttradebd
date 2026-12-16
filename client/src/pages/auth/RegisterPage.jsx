import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Mail, ShoppingBag, Store } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import LogoIcon from '../../components/brand/LogoIcon';
import Button from '../../components/ui/Button';
import OtpInput from '../../components/ui/OtpInput';

const RoleCard = ({ value, selectedRole, onSelect, title, description, Icon }) => {
  const active = selectedRole === value;
  return (
    <button
      type="button"
      onClick={() => onSelect(value)}
      className={`w-full text-left p-5 rounded-md border transition-colors duration-150 flex items-start gap-4 ${
        active
          ? 'border-brand-light-500 dark:border-brand-500 bg-canvas-light dark:bg-surface-raised'
          : 'border-border-light dark:border-border bg-surface-light dark:bg-surface hover:border-brand-400'
      }`}
    >
      <div className="w-9 h-9 rounded-sm border border-border-hairline-light dark:border-border-hairline flex items-center justify-center shrink-0 mt-0.5">
        <Icon
          aria-hidden="true"
          strokeWidth={1.5}
          className="w-[18px] h-[18px] text-ink-secondary-light dark:text-ink-secondary"
        />
      </div>
      <div>
        <h2 className="text-[16px] font-semibold text-ink-primary-light dark:text-ink-primary">
          {title}
        </h2>
        <p className="text-[13px]/[1.5] text-ink-secondary-light dark:text-ink-secondary mt-1">
          {description}
        </p>
      </div>
    </button>
  );
};

const Field = ({ label, name, type = 'text', placeholder, optional, form, errors, setForm }) => {
  const id = `reg-${name}`;
  const hasError = Boolean(errors[name]);
  const cls = `w-full rounded-sm px-3.5 py-2.5 text-[15px] bg-surface-light dark:bg-surface-raised border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none transition-colors duration-150 ${
    hasError
      ? 'border-status-hold-light dark:border-status-hold'
      : 'border-border-light dark:border-border focus:border-brand-400'
  }`;

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
      >
        {label}
        {optional && (
          <span className="text-ink-tertiary-light dark:text-ink-tertiary font-normal ml-1.5">
            (optional)
          </span>
        )}
      </label>
      {type === 'textarea' ? (
        <textarea
          id={id}
          rows={3}
          placeholder={placeholder}
          value={form[name]}
          onChange={(e) => setForm((f) => ({ ...f, [name]: e.target.value }))}
          className={`${cls} resize-none`}
        />
      ) : (
        <input
          id={id}
          type={type}
          placeholder={placeholder}
          value={form[name]}
          onChange={(e) => setForm((f) => ({ ...f, [name]: e.target.value }))}
          autoComplete={name === 'email' ? 'email' : name === 'password' ? 'new-password' : 'off'}
          className={cls}
        />
      )}
      {hasError && (
        <p className="mt-1.5 text-[13px] text-status-hold-light dark:text-[#D17B84]">
          {errors[name]}
        </p>
      )}
    </div>
  );
};

const RegisterPage = () => {
  const { register, verifyEmail, resendOtp } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [role, setRole] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    shopName: '',
    shopDescription: '',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  const [pendingEmail, setPendingEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpSuccess, setOtpSuccess] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const validate = () => {
    const e = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      e.name = 'Name must be at least 2 characters';
    }
    if (!form.email || !/\S+@\S+\.\S+/.test(form.email)) {
      e.email = 'Enter a valid email address';
    }
    if (!form.password || form.password.length < 8) {
      e.password = 'Password needs at least 8 characters';
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(form.password)) {
      e.password = 'Include uppercase, lowercase, and at least one number';
    }
    if (form.password !== form.confirmPassword) {
      e.confirmPassword = 'Passwords do not match';
    }
    if (role === 'seller' && !form.shopName.trim()) {
      e.shopName = 'Shop name is required for sellers';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setApiError('');
    try {
      const res = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role,
        ...(role === 'seller' && {
          shopName: form.shopName.trim(),
          shopDescription: form.shopDescription.trim(),
        }),
      });
      setPendingEmail(res.data.email);
      setResendCooldown(60);
      setStep(3);
    } catch (err) {
      setApiError(err.response?.data?.message || 'Registration failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (otp.length < 6) {
      setOtpError('Enter the full 6-digit verification code');
      return;
    }
    setVerifying(true);
    setOtpError('');
    setOtpSuccess('');
    try {
      const user = await verifyEmail(pendingEmail, otp);
      setOtpSuccess('Email verified. Redirecting to your account.');
      setTimeout(() => {
        navigate(user.role === 'seller' ? '/seller/products' : '/', { replace: true });
      }, 700);
    } catch (err) {
      setOtpError(err.response?.data?.message || 'Invalid or expired code');
      setOtp('');
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = useCallback(async () => {
    if (resendCooldown > 0) return;
    setOtpError('');
    setOtpSuccess('');
    try {
      await resendOtp(pendingEmail);
      setOtpSuccess('A new verification code was sent to your inbox');
      setResendCooldown(60);
      setOtp('');
    } catch (err) {
      setOtpError(err.response?.data?.message || 'Could not resend verification code');
    }
  }, [resendCooldown, pendingEmail, resendOtp]);

  const fp = { form, errors, setForm };

  return (
    <div className="min-h-screen bg-canvas-light dark:bg-canvas flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-2">
          <Link to="/" className="inline-flex items-center gap-2 mb-3">
            <LogoIcon size="md" />
            <span className="font-semibold text-[16px] tracking-tight text-ink-primary-light dark:text-ink-primary">
              TrustTrade BD
            </span>
          </Link>
          <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
            Create account
          </h1>
          <p className="font-mono tabular-nums text-[13px] text-ink-tertiary-light dark:text-ink-tertiary">
            Step {step} of 3
          </p>
        </div>

        {/* Step 1: Role */}
        {step === 1 && (
          <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-4">
            <p className="text-[14px] font-medium text-ink-secondary-light dark:text-ink-secondary">
              Select how you plan to use TrustTrade BD
            </p>
            <RoleCard
              value="buyer"
              selectedRole={role}
              onSelect={(v) => {
                setRole(v);
                setStep(2);
              }}
              title="Shop as a buyer"
              Icon={ShoppingBag}
              description="Browse products, lock payments in escrow, and verify parcels before release."
            />
            <RoleCard
              value="seller"
              selectedRole={role}
              onSelect={(v) => {
                setRole(v);
                setStep(2);
              }}
              title="Sell as a merchant"
              Icon={Store}
              description="List products, ship through supported couriers, and receive automatic escrow payouts."
            />
            <p className="pt-3 border-t border-border-hairline-light dark:border-border-hairline text-center text-[13px] text-ink-secondary-light dark:text-ink-secondary">
              Already registered?{' '}
              <Link
                to="/login"
                className="text-brand-light-500 dark:text-brand-400 font-medium hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        )}

        {/* Step 2: Details */}
        {step === 2 && (
          <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-border-hairline-light dark:border-border-hairline">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setStep(1)}
                aria-label="Back to role selection"
                className="px-1.5"
              >
                <ArrowLeft aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
              </Button>
              <span className="text-[13px] text-ink-secondary-light dark:text-ink-secondary">
                Account role:{' '}
                <span className="font-semibold text-ink-primary-light dark:text-ink-primary capitalize">
                  {role}
                </span>
              </span>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <Field label="Full name" name="name" placeholder="Rahim Uddin" {...fp} />
              <Field label="Email" name="email" type="email" placeholder="rahim@example.com" {...fp} />
              <Field label="Password" name="password" type="password" placeholder="At least 8 characters" {...fp} />
              <Field
                label="Confirm password"
                name="confirmPassword"
                type="password"
                placeholder="Repeat password"
                {...fp}
              />

              {role === 'seller' && (
                <div className="pt-4 border-t border-border-hairline-light dark:border-border-hairline space-y-4">
                  <h2 className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary">
                    Shop details
                  </h2>
                  <Field label="Shop name" name="shopName" placeholder="Rahim's Electronics" {...fp} />
                  <Field
                    label="Shop description"
                    name="shopDescription"
                    type="textarea"
                    placeholder="What products do you sell"
                    optional
                    {...fp}
                  />
                </div>
              )}

              {apiError && (
                <p
                  role="alert"
                  className="text-[13px] text-status-hold-light dark:text-[#D17B84] border border-status-hold-light dark:border-status-hold rounded-sm px-3.5 py-2.5"
                >
                  {apiError}
                </p>
              )}

              <Button type="submit" variant="primary" loading={loading} className="w-full py-2.5">
                {loading ? 'Creating account' : 'Create account'}
              </Button>
            </form>

            <p className="pt-3 border-t border-border-hairline-light dark:border-border-hairline text-center text-[13px] text-ink-secondary-light dark:text-ink-secondary">
              Already registered?{' '}
              <Link
                to="/login"
                className="text-brand-light-500 dark:text-brand-400 font-medium hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        )}

        {/* Step 3: OTP */}
        {step === 3 && (
          <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-sm border border-border-hairline-light dark:border-border-hairline flex items-center justify-center shrink-0">
                <Mail
                  aria-hidden="true"
                  strokeWidth={1.5}
                  className="w-[18px] h-[18px] text-brand-light-500 dark:text-brand-400"
                />
              </div>
              <div className="min-w-0">
                <h2 className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
                  Verify your email
                </h2>
                <p className="text-[13px]/[1.5] text-ink-secondary-light dark:text-ink-secondary mt-0.5 break-all">
                  Enter the 6-digit code sent to {pendingEmail}
                </p>
              </div>
            </div>

            <form onSubmit={handleVerify} className="space-y-5">
              <div>
                <OtpInput value={otp} onChange={setOtp} disabled={verifying || Boolean(otpSuccess)} />
                <p className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary text-center mt-3">
                  Expires in 10 minutes
                </p>
              </div>

              {otpError && (
                <p
                  role="alert"
                  className="text-[13px] text-status-hold-light dark:text-[#D17B84] border border-status-hold-light dark:border-status-hold rounded-sm px-3.5 py-2.5"
                >
                  {otpError}
                </p>
              )}

              {otpSuccess && (
                <div className="flex items-center gap-2 border border-brand-light-500/40 dark:border-brand-500/40 rounded-sm px-3.5 py-2.5 text-[13px] text-ink-primary-light dark:text-ink-primary">
                  <CheckCircle2
                    aria-hidden="true"
                    className="w-4 h-4 text-brand-light-500 dark:text-brand-400 shrink-0"
                    strokeWidth={1.5}
                  />
                  <span>{otpSuccess}</span>
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                loading={verifying}
                disabled={verifying || otp.length < 6 || Boolean(otpSuccess)}
                className="w-full py-2.5"
              >
                {verifying ? 'Verifying' : 'Verify email'}
              </Button>
            </form>

            <div className="pt-4 border-t border-border-hairline-light dark:border-border-hairline flex items-center justify-between gap-2 text-[13px]">
              <Button
                variant="ghost"
                size="sm"
                className="px-0"
                onClick={() => {
                  setStep(2);
                  setOtp('');
                  setOtpError('');
                  setOtpSuccess('');
                }}
              >
                Back to details
              </Button>
              <button
                type="button"
                onClick={handleResend}
                disabled={resendCooldown > 0}
                className={`font-mono tabular-nums font-medium ${
                  resendCooldown > 0
                    ? 'text-ink-tertiary-light dark:text-ink-tertiary cursor-not-allowed'
                    : 'text-brand-light-500 dark:text-brand-400 hover:underline'
                }`}
              >
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RegisterPage;
