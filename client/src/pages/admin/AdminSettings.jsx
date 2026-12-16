import { useState, useEffect, useCallback } from 'react';
import { adminApi } from '../../api/adminApi';
import { useFeedback } from '../../context/FeedbackContext';
import Button from '../../components/ui/Button';

const AdminSettings = () => {
  const { toast } = useFeedback();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [platformFeePercent, setPlatformFeePercent] = useState('2.5');

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await adminApi.getSettings();
      if (data?.data?.settings) {
        setPlatformFeePercent(String(data.data.settings.platformFeePercent ?? 2.5));
      }
    } catch {
      toast.error('Failed to load settings');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await adminApi.updateSettings({
        platformFeePercent: parseFloat(platformFeePercent),
      });
      if (data?.data?.settings) {
        setPlatformFeePercent(String(data.data.settings.platformFeePercent));
      }
      toast.success(data.message || 'Settings saved');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
          Settings
        </h1>
        <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary mt-1">
          Configure the platform escrow release fee
        </p>
      </div>

      {loading ? (
        <div className="h-44 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
      ) : (
        <form
          onSubmit={handleSave}
          className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-5"
        >
          <div>
            <label
              htmlFor="platform-fee-percent"
              className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
            >
              Platform fee percentage
            </label>
            <div className="relative max-w-xs">
              <input
                id="platform-fee-percent"
                type="number"
                step="0.1"
                min="0"
                max="100"
                required
                value={platformFeePercent}
                onChange={(e) => setPlatformFeePercent(e.target.value)}
                placeholder="2.5"
                className="w-full rounded-sm pl-3.5 pr-9 py-2.5 font-mono tabular-nums text-[15px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400"
              />
              <span className="font-mono text-[14px] text-ink-tertiary-light dark:text-ink-tertiary absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                %
              </span>
            </div>
            <p className="mt-1.5 text-[13px] text-ink-tertiary-light dark:text-ink-tertiary">
              Deducted from seller payouts when an order transitions to Released.
            </p>
          </div>

          <div className="pt-4 border-t border-border-hairline-light dark:border-border-hairline flex justify-end">
            <Button type="submit" variant="primary" loading={saving}>
              Save changes
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};

export default AdminSettings;
