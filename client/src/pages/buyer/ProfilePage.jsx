import { useState } from 'react';
import { Upload } from 'lucide-react';
import { useAuth, api } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';

const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const Field = ({ label, name, type = 'text', placeholder, value, onChange, error, hint }) => {
  const id = `profile-${name}`;
  const hasError = Boolean(error);

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
      >
        {label}
      </label>
      <input
        id={id}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(name, e.target.value)}
        className={`w-full rounded-sm px-3.5 py-2.5 text-[15px] bg-surface-light dark:bg-surface-raised border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none transition-colors duration-150 ${
          hasError
            ? 'border-status-hold-light dark:border-status-hold'
            : 'border-border-light dark:border-border focus:border-brand-400'
        }`}
      />
      {hint && !error && (
        <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary mt-1.5">{hint}</p>
      )}
      {error && (
        <p className="text-[13px] text-status-hold-light dark:text-[#D17B84] mt-1.5">{error}</p>
      )}
    </div>
  );
};

const ProfilePage = () => {
  const { user, updateUser } = useAuth();
  const { toast } = useFeedback();

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    shopName: user?.sellerProfile?.shopName || '',
    shopDescription: user?.sellerProfile?.shopDescription || '',
  });
  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [profileErrors, setProfileErrors] = useState({});
  const [pwErrors, setPwErrors] = useState({});
  const [profileLoading, setProfileLoad] = useState(false);
  const [pwLoading, setPwLoad] = useState(false);
  const [profileError, setProfileErr] = useState('');
  const [pwError, setPwErr] = useState('');
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const setProfile = (key, val) => setProfileForm((f) => ({ ...f, [key]: val }));
  const setPw = (key, val) => setPwForm((f) => ({ ...f, [key]: val }));

  const handleProfileSave = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!profileForm.name.trim() || profileForm.name.trim().length < 2) {
      errs.name = 'Name must be at least 2 characters';
    }
    setProfileErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setProfileLoad(true);
    setProfileErr('');
    try {
      const payload = { name: profileForm.name.trim(), phone: profileForm.phone.trim() };
      if (user?.role === 'seller') {
        payload.shopName = profileForm.shopName.trim();
        payload.shopDescription = profileForm.shopDescription.trim();
      }
      const { data } = await api.put('/auth/update-profile', payload);
      updateUser(data.data.user);
      toast.success('Profile updated');
    } catch (err) {
      setProfileErr(err.response?.data?.message || 'Profile update failed');
    } finally {
      setProfileLoad(false);
    }
  };

  const handlePwSave = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!pwForm.currentPassword) errs.currentPassword = 'Enter your current password';
    if (!pwForm.newPassword || pwForm.newPassword.length < 8) {
      errs.newPassword = 'Password needs at least 8 characters';
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(pwForm.newPassword)) {
      errs.newPassword = 'Include uppercase, lowercase, and at least one number';
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }
    setPwErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setPwLoad(true);
    setPwErr('');
    try {
      const { data } = await api.put('/auth/change-password', {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      if (data?.token) {
        localStorage.setItem('tt_token', data.token);
      }
      if (data?.data?.user) {
        updateUser(data.data.user);
      }
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password updated');
    } catch (err) {
      setPwErr(err.response?.data?.message || 'Password change failed');
    } finally {
      setPwLoad(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setAvatarUploading(true);
    const formData = new FormData();
    formData.append('image', file);
    try {
      const { data } = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (data.status === 'success') {
        const res = await api.put('/auth/update-profile', { avatar: data.data.url });
        updateUser(res.data.data.user);
        setAvatarFailed(false);
        toast.success('Avatar updated');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Avatar upload failed');
    } finally {
      setAvatarUploading(false);
    }
  };

  const roleLabel = { buyer: 'Buyer', seller: 'Seller', admin: 'Admin' };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
          Profile
        </h1>
        <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary mt-1">
          Account details, shop settings, and password security
        </p>
      </div>

      {/* Identity card (Level 1) */}
      <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="relative shrink-0 self-start sm:self-center">
          {user?.avatar && !avatarFailed ? (
            <img
              src={user.avatar}
              alt={user.name}
              onError={() => setAvatarFailed(true)}
              className={`w-16 h-16 rounded-md object-cover border border-border-light dark:border-border ${
                avatarUploading ? 'opacity-50' : ''
              }`}
            />
          ) : (
            <span
              aria-hidden="true"
              className="w-16 h-16 rounded-md bg-canvas-light dark:bg-surface-raised border border-border-light dark:border-border text-[18px] font-semibold text-ink-primary-light dark:text-ink-primary flex items-center justify-center"
            >
              {getInitials(user?.name)}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <p className="text-[18px]/[1.3] font-semibold text-ink-primary-light dark:text-ink-primary truncate">
            {user?.name}
          </p>
          <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary truncate">
            {user?.email}
          </p>
          <div className="flex items-center gap-2.5 flex-wrap pt-1">
            <Badge variant={user?.role === 'seller' ? 'brand' : user?.role === 'admin' ? 'seal' : 'shipped'}>
              {roleLabel[user?.role] || user?.role}
            </Badge>
            {user?.wallet && user?.role !== 'admin' && (
              <span className="font-mono tabular-nums text-[12px] text-ink-secondary-light dark:text-ink-secondary">
                ৳{(user.wallet.availableBalance ?? user.wallet.balance ?? 0).toLocaleString('en-BD')} available
              </span>
            )}
          </div>
        </div>

        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-border-light dark:border-border text-[13px] font-semibold text-ink-primary-light dark:text-ink-primary hover:bg-canvas-light dark:hover:bg-surface-raised transition-colors duration-150 self-start sm:self-center shrink-0">
          <Upload aria-hidden="true" className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>{avatarUploading ? 'Uploading' : 'Change photo'}</span>
          <input
            type="file"
            className="hidden"
            accept="image/*"
            onChange={handleAvatarChange}
            disabled={avatarUploading}
          />
        </label>
      </div>

      {/* Personal Information */}
      <section className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-5">
        <h2 className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
          Personal information
        </h2>
        <form onSubmit={handleProfileSave} className="space-y-4">
          <Field
            label="Full name"
            name="name"
            placeholder="Rahim Uddin"
            value={profileForm.name}
            onChange={setProfile}
            error={profileErrors.name}
          />
          <Field
            label="Phone"
            name="phone"
            placeholder="01XXXXXXXXX"
            value={profileForm.phone}
            onChange={setProfile}
            error={profileErrors.phone}
          />

          {user?.role === 'seller' && (
            <div className="pt-4 border-t border-border-hairline-light dark:border-border-hairline space-y-4">
              <h3 className="text-[15px] font-semibold text-ink-primary-light dark:text-ink-primary">
                Shop details
              </h3>
              <Field
                label="Shop name"
                name="shopName"
                placeholder="Rahim's Electronics"
                value={profileForm.shopName}
                onChange={setProfile}
                error={profileErrors.shopName}
              />
              <Field
                label="Shop description"
                name="shopDescription"
                placeholder="What products do you sell"
                value={profileForm.shopDescription}
                onChange={setProfile}
              />
            </div>
          )}

          {profileError && (
            <p
              role="alert"
              className="text-[13px] text-status-hold-light dark:text-[#D17B84] border border-status-hold-light dark:border-status-hold rounded-sm px-3.5 py-2.5"
            >
              {profileError}
            </p>
          )}

          <div className="pt-1">
            <Button type="submit" variant="primary" loading={profileLoading} className="w-full">
              {profileLoading ? 'Saving' : 'Save changes'}
            </Button>
          </div>
        </form>
      </section>

      {/* Change Password */}
      <section className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-5">
        <h2 className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
          Change password
        </h2>
        <form onSubmit={handlePwSave} className="space-y-4">
          <Field
            label="Current password"
            name="currentPassword"
            type="password"
            placeholder="Enter current password"
            value={pwForm.currentPassword}
            onChange={setPw}
            error={pwErrors.currentPassword}
          />
          <Field
            label="New password"
            name="newPassword"
            type="password"
            placeholder="At least 8 characters"
            value={pwForm.newPassword}
            onChange={setPw}
            error={pwErrors.newPassword}
            hint="Must contain uppercase, lowercase, and at least one number"
          />
          <Field
            label="Confirm new password"
            name="confirmPassword"
            type="password"
            placeholder="Repeat new password"
            value={pwForm.confirmPassword}
            onChange={setPw}
            error={pwErrors.confirmPassword}
          />

          {pwError && (
            <p
              role="alert"
              className="text-[13px] text-status-hold-light dark:text-[#D17B84] border border-status-hold-light dark:border-status-hold rounded-sm px-3.5 py-2.5"
            >
              {pwError}
            </p>
          )}

          <div className="pt-1">
            <Button type="submit" variant="secondary" loading={pwLoading} className="w-full">
              {pwLoading ? 'Updating' : 'Change password'}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
};

export default ProfilePage;
