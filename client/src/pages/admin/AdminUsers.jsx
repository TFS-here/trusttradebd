import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { useFeedback } from '../../context/FeedbackContext';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';

const BlockUserModal = ({ userEmail, onConfirm, onCancel }) => {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [loading, onCancel]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Enter an administrative note explaining why this account is blocked');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await onConfirm(reason.trim());
    } catch (err) {
      setError(err.response?.data?.message || 'Could not block user');
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="block-user-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        onClick={() => {
          if (!loading) onCancel();
        }}
        className="fixed inset-0 bg-canvas-light/70 dark:bg-canvas/70"
      />
      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 4 }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[460px] rounded-lg bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border shadow-overlay-light dark:shadow-overlay p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="block-user-title"
              className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary"
            >
              Block account
            </h2>
            <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary truncate mt-0.5">
              {userEmail}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close dialog"
            className="p-1 -mr-1 -mt-1 rounded-sm text-ink-tertiary-light dark:text-ink-tertiary hover:text-ink-primary-light dark:hover:text-ink-primary"
          >
            <X aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div>
          <label
            htmlFor="block-user-notes"
            className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
          >
            Admin notes (required)
          </label>
          <textarea
            id="block-user-notes"
            autoFocus
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            placeholder="Describe the policy violation or risk signal"
            className={`w-full rounded-sm px-3.5 py-2.5 text-[14px] bg-surface-light dark:bg-surface border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none resize-none ${
              error
                ? 'border-status-hold-light dark:border-status-hold'
                : 'border-border-light dark:border-border focus:border-brand-400'
            }`}
          />
          {error && (
            <p className="mt-1.5 text-[13px] text-status-hold-light dark:text-[#D17B84]">{error}</p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={loading}>
            Block user
          </Button>
        </div>
      </motion.form>
    </div>
  );
};

const USER_TABS = [
  { key: 'all', label: 'All', role: '', isBlocked: '' },
  { key: 'buyer', label: 'Buyers', role: 'buyer', isBlocked: '' },
  { key: 'seller', label: 'Sellers', role: 'seller', isBlocked: '' },
  { key: 'blocked', label: 'Blocked', role: '', isBlocked: 'true' },
];

const ROLE_BADGE_VARIANT = {
  buyer: 'shipped',
  seller: 'brand',
  admin: 'seal',
};

const AdminUsers = () => {
  const { toast } = useFeedback();
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const tab = USER_TABS.find((t) => t.key === activeTab) || USER_TABS[0];
      const params = { page, limit: 20 };
      if (tab.role) params.role = tab.role;
      if (tab.isBlocked) params.isBlocked = tab.isBlocked;
      if (search.trim()) params.search = search.trim();
      const { data } = await adminApi.getUsers(params);
      setUsers(data.data.users);
      setPagination(data.data.pagination);
    } finally {
      setLoading(false);
    }
  }, [activeTab, search, page]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleBlock = async (userId, reason) => {
    await adminApi.blockUser(userId, reason);
    setUsers((p) =>
      p.map((u) => (u._id === userId ? { ...u, isBlocked: true, blockedReason: reason } : u))
    );
    setModal(null);
    toast.success('User blocked');
  };

  const handleUnblock = async (userId) => {
    try {
      await adminApi.unblockUser(userId);
      setUsers((p) =>
        p.map((u) => (u._id === userId ? { ...u, isBlocked: false, blockedReason: '' } : u))
      );
      toast.success('User unblocked');
    } catch {
      toast.error('Failed to unblock user');
    }
  };

  const handleRoleChange = async (userId, role) => {
    try {
      await adminApi.changeRole(userId, role);
      setUsers((p) => p.map((u) => (u._id === userId ? { ...u, role } : u)));
      toast.success(`Role updated to ${role}`);
    } catch {
      toast.error('Failed to change user role');
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
            Users
          </h1>
          {pagination && (
            <p className="font-mono tabular-nums text-[13px] text-ink-tertiary-light dark:text-ink-tertiary mt-1">
              {pagination.total.toLocaleString('en-BD')} accounts
            </p>
          )}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            aria-hidden="true"
            strokeWidth={1.5}
            className="w-4 h-4 text-ink-tertiary-light dark:text-ink-tertiary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name or email"
            aria-label="Search users"
            className="w-full rounded-sm pl-9 pr-3 py-2 text-[14px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400"
          />
        </div>
      </div>

      {/* Filter tabs */}
      <div
        role="tablist"
        aria-label="Filter users"
        className="flex items-center gap-6 overflow-x-auto border-b border-border-hairline-light dark:border-border-hairline"
      >
        {USER_TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveTab(tab.key);
                setPage(1);
              }}
              className={`relative shrink-0 py-3 text-[14px] font-medium transition-colors duration-150 ${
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

      {/* Level 0 Users Table */}
      <div className="overflow-x-auto">
        {loading ? (
          <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-b border-border-hairline-light dark:border-border-hairline">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="py-4 flex justify-between gap-4">
                <div className="h-4 w-48 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
                <div className="h-4 w-24 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
              </div>
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="py-12 text-center border-b border-border-hairline-light dark:border-border-hairline text-[14px] text-ink-secondary-light dark:text-ink-secondary">
            No accounts match your filter
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-hairline-light dark:border-border-hairline text-[12px]/[1.4] font-semibold text-ink-secondary-light dark:text-ink-secondary">
                <th className="py-3 pr-4">Account</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Wallet</th>
                <th className="py-3 pl-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline-light dark:divide-border-hairline border-b border-border-hairline-light dark:border-border-hairline">
              {users.map((user) => (
                <tr
                  key={user._id}
                  className={`hover:bg-surface-light dark:hover:bg-surface transition-colors duration-150 ${
                    user.isBlocked ? 'opacity-65' : ''
                  }`}
                >
                  <td className="py-3.5 pr-4">
                    <Link
                      to={`/admin/users/${user._id}`}
                      className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary hover:text-brand-light-500 dark:hover:text-brand-400 block"
                    >
                      {user.name}
                    </Link>
                    <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                      {user.email}
                    </p>
                    {user.isBlocked && user.blockedReason && (
                      <p className="text-[12px] text-status-hold-light dark:text-[#D17B84] mt-0.5 truncate max-w-xs">
                        Reason: {user.blockedReason}
                      </p>
                    )}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {user.role !== 'admin' ? (
                      <select
                        value={user.role}
                        aria-label={`Role for ${user.name}`}
                        onChange={(e) => handleRoleChange(user._id, e.target.value)}
                        className="rounded-sm px-2.5 py-1 text-[13px] font-medium bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary focus:outline-none focus:border-brand-400 capitalize"
                      >
                        <option value="buyer">Buyer</option>
                        <option value="seller">Seller</option>
                      </select>
                    ) : (
                      <Badge variant={ROLE_BADGE_VARIANT.admin}>Admin</Badge>
                    )}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {user.isBlocked ? (
                      <Badge variant="hold">Blocked</Badge>
                    ) : (
                      <Badge variant="released">Active</Badge>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[14px] font-medium text-ink-primary-light dark:text-ink-primary whitespace-nowrap">
                    ৳{(user.wallet?.balance ?? 0).toLocaleString('en-BD')}
                  </td>
                  <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {user.isBlocked ? (
                        <Button variant="ghost" size="sm" onClick={() => handleUnblock(user._id)}>
                          Unblock
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setModal({ userId: user._id, userEmail: user.email })}
                          className="text-status-hold-light dark:text-[#D17B84]"
                        >
                          Block
                        </Button>
                      )}
                      {user.role === 'seller' && (
                        <Button
                          as={Link}
                          to={`/admin/users/${user._id}/products`}
                          variant="ghost"
                          size="sm"
                        >
                          Products
                        </Button>
                      )}
                      <Button as={Link} to={`/admin/users/${user._id}`} variant="ghost" size="sm">
                        View
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {pagination && pagination.pages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={!pagination.hasPrev}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <span className="font-mono tabular-nums text-[13px] text-ink-secondary-light dark:text-ink-secondary">
            Page {pagination.page} of {pagination.pages}
          </span>
          <Button
            variant="ghost"
            size="sm"
            disabled={!pagination.hasNext}
            onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
          >
            Next
          </Button>
        </div>
      )}

      <AnimatePresence>
        {modal && (
          <BlockUserModal
            userEmail={modal.userEmail}
            onConfirm={(reason) => handleBlock(modal.userId, reason)}
            onCancel={() => setModal(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminUsers;
