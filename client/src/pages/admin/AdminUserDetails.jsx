import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Star } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import Badge, { EscrowStatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';

const ROLE_LABEL = {
  buyer: 'Buyer',
  seller: 'Seller',
  admin: 'Admin',
};

const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const UserAvatar = ({ user }) => {
  const [failed, setFailed] = useState(false);

  if (user?.avatar && !failed) {
    return (
      <img
        src={user.avatar}
        alt={user.name}
        onError={() => setFailed(true)}
        className="w-16 h-16 rounded-md object-cover border border-border-hairline-light dark:border-border-hairline shrink-0"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="w-16 h-16 rounded-md bg-canvas-light dark:bg-surface-raised border border-border-light dark:border-border text-[18px] font-semibold text-ink-primary-light dark:text-ink-primary flex items-center justify-center shrink-0"
    >
      {getInitials(user?.name)}
    </span>
  );
};

const AdminUserDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchUser = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getUser(id);
      setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load user details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  if (loading) {
    return (
      <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
        <div className="h-8 w-48 rounded-sm bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
        <div className="h-64 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 max-w-7xl mx-auto text-center py-20 space-y-4">
        <p className="text-[15px] text-status-hold-light dark:text-[#D17B84]">{error}</p>
        <Button variant="secondary" size="sm" onClick={() => navigate('/admin/users')}>
          Back to users
        </Button>
      </div>
    );
  }

  const { user, orders, txSummary } = data;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/admin/users')}
            className="px-0"
          >
            <ArrowLeft aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
            <span>Back to users</span>
          </Button>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
              {user.name}
            </h1>
            <Badge variant={user.role === 'seller' ? 'brand' : user.role === 'admin' ? 'seal' : 'shipped'}>
              {ROLE_LABEL[user.role] || user.role}
            </Badge>
            {user.isBlocked && <Badge variant="hold">Blocked</Badge>}
          </div>
        </div>

        {user.role === 'seller' && (
          <Button as={Link} to={`/admin/users/${user._id}/products`} variant="secondary" size="sm">
            View seller products
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-4">
            <div className="flex items-center gap-4">
              <UserAvatar user={user} />
              <div className="min-w-0">
                <p className="text-[16px] font-semibold text-ink-primary-light dark:text-ink-primary truncate">
                  {user.name}
                </p>
                <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary truncate">
                  {user.email}
                </p>
              </div>
            </div>

            <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-t border-border-hairline-light dark:border-border-hairline text-[13px]">
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-ink-secondary-light dark:text-ink-secondary">Joined</span>
                <span className="font-mono tabular-nums text-ink-primary-light dark:text-ink-primary">
                  {new Date(user.createdAt).toLocaleDateString('en-BD', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-ink-secondary-light dark:text-ink-secondary">Account ID</span>
                <span className="font-mono tabular-nums text-ink-primary-light dark:text-ink-primary">
                  #{user._id.slice(-8).toUpperCase()}
                </span>
              </div>
            </div>

            {user.isBlocked && user.blockedReason && (
              <div className="border border-status-hold-light dark:border-status-hold rounded-sm px-3.5 py-2.5 text-[13px] text-ink-primary-light dark:text-ink-primary">
                Block reason: {user.blockedReason}
              </div>
            )}
          </div>

          <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-4">
            <h2 className="text-[16px] font-semibold text-ink-primary-light dark:text-ink-primary">
              Wallet summary
            </h2>
            <div className="space-y-3">
              <div>
                <p className="text-[12px] text-ink-secondary-light dark:text-ink-secondary">
                  Available balance
                </p>
                <p className="font-mono tabular-nums text-[24px] font-semibold text-brand-light-500 dark:text-brand-400">
                  ৳{(user.wallet?.balance ?? 0).toLocaleString('en-BD')}
                </p>
              </div>
              <div className="pt-3 border-t border-border-hairline-light dark:border-border-hairline">
                <p className="text-[12px] text-ink-secondary-light dark:text-ink-secondary">
                  In escrow
                </p>
                <p className="font-mono tabular-nums text-[18px] font-semibold text-seal-light dark:text-seal">
                  ৳{(user.wallet?.escrowBalance ?? 0).toLocaleString('en-BD')}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-8 space-y-6">
          {user.role === 'seller' && user.sellerProfile && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-5">
                <p className="text-[12px] text-ink-secondary-light dark:text-ink-secondary">Shop name</p>
                <p className="text-[16px] font-semibold text-ink-primary-light dark:text-ink-primary mt-1 truncate">
                  {user.sellerProfile.shopName || user.name}
                </p>
              </div>
              <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-5">
                <p className="text-[12px] text-ink-secondary-light dark:text-ink-secondary">Total sales</p>
                <p className="font-mono tabular-nums text-[20px] font-semibold text-ink-primary-light dark:text-ink-primary mt-1">
                  {(user.sellerProfile.totalSales || 0).toLocaleString('en-BD')}
                </p>
              </div>
              <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-5">
                <p className="text-[12px] text-ink-secondary-light dark:text-ink-secondary">Rating</p>
                <p className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[20px] font-semibold text-ink-primary-light dark:text-ink-primary mt-1">
                  <Star
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="w-4 h-4 text-seal-light dark:text-seal fill-current"
                  />
                  <span>{(user.sellerProfile.rating || 0).toFixed(1)}</span>
                </p>
              </div>
            </div>
          )}

          {/* Recent Orders — Level 0 table */}
          <section className="space-y-3">
            <h2 className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
              Recent orders
            </h2>
            {orders.length === 0 ? (
              <div className="py-10 text-center border-y border-border-hairline-light dark:border-border-hairline text-[14px] text-ink-secondary-light dark:text-ink-secondary">
                No orders found
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border-hairline-light dark:border-border-hairline text-[12px]/[1.4] font-semibold text-ink-secondary-light dark:text-ink-secondary">
                      <th className="py-3 pr-4">Order</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 pl-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-hairline-light dark:divide-border-hairline border-b border-border-hairline-light dark:border-border-hairline">
                    {orders.map((order) => (
                      <tr
                        key={order._id}
                        className="hover:bg-surface-light dark:hover:bg-surface transition-colors duration-150"
                      >
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <Link
                            to={`/orders/${order._id}`}
                            className="font-mono tabular-nums text-[13px] font-semibold text-ink-primary-light dark:text-ink-primary hover:text-brand-light-500 dark:hover:text-brand-400"
                          >
                            #{order._id.slice(-8).toUpperCase()}
                          </Link>
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-[13px] text-ink-tertiary-light dark:text-ink-tertiary whitespace-nowrap">
                          {new Date(order.createdAt).toLocaleDateString('en-BD', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <EscrowStatusBadge status={order.escrowStatus} />
                        </td>
                        <td className="py-3.5 pl-4 text-right font-mono tabular-nums text-[14px] font-medium text-ink-primary-light dark:text-ink-primary whitespace-nowrap">
                          ৳{order.totalAmount.toLocaleString('en-BD')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Transaction Summary — Level 0 ledger rows */}
          <section className="space-y-3">
            <h2 className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
              Transaction summary
            </h2>
            {txSummary.length === 0 ? (
              <div className="py-10 text-center border-y border-border-hairline-light dark:border-border-hairline text-[14px] text-ink-secondary-light dark:text-ink-secondary">
                No transactions recorded
              </div>
            ) : (
              <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
                {txSummary.map((tx) => (
                  <div key={tx._id} className="py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-[14px] font-medium text-ink-primary-light dark:text-ink-primary capitalize">
                        {String(tx._id).replace(/_/g, ' ').toLowerCase()}
                      </p>
                      <p className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                        {tx.count} record{tx.count !== 1 ? 's' : ''}
                      </p>
                    </div>
                    <p className="font-mono tabular-nums text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary">
                      ৳{tx.total.toLocaleString('en-BD')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default AdminUserDetails;
