import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import Button from '../../components/ui/Button';
import { EscrowStatusBadge } from '../../components/ui/Badge';

const BREAKDOWN_META = [
  { key: 'LOCKED', label: 'In escrow', barClass: 'bg-seal-light dark:bg-seal' },
  { key: 'SHIPPED', label: 'Shipped', barClass: 'bg-status-shipped-light dark:bg-status-shipped' },
  { key: 'DELIVERED', label: 'Delivered', barClass: 'bg-status-delivered-light dark:bg-status-delivered' },
  { key: 'RELEASED', label: 'Released', barClass: 'bg-brand-light-500 dark:bg-brand-500' },
  { key: 'ON_HOLD', label: 'Under dispute', barClass: 'bg-status-hold-light dark:bg-status-hold' },
  { key: 'REFUNDED', label: 'Refunded', barClass: 'bg-status-neutral-light dark:bg-status-neutral' },
];

const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const SellerAvatar = ({ seller }) => {
  const [failed, setFailed] = useState(false);
  const label = seller.sellerProfile?.shopName || seller.name || 'Seller';

  if (seller.avatar && !failed) {
    return (
      <img
        src={seller.avatar}
        alt={label}
        onError={() => setFailed(true)}
        className="w-8 h-8 rounded-md object-cover border border-border-hairline-light dark:border-border-hairline shrink-0"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="w-8 h-8 rounded-md bg-canvas-light dark:bg-surface-raised border border-border-light dark:border-border text-[12px] font-semibold text-ink-primary-light dark:text-ink-primary flex items-center justify-center shrink-0"
    >
      {getInitials(label)}
    </span>
  );
};

const StatCard = ({ label, value, sub, delta }) => (
  <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-5 space-y-1.5">
    <p className="text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary">
      {label}
    </p>
    <p className="font-mono tabular-nums text-[28px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
      {value}
    </p>
    {delta !== undefined && delta !== null ? (
      <p
        className={`font-mono tabular-nums text-[12px] font-medium ${
          delta >= 0
            ? 'text-brand-light-500 dark:text-brand-400'
            : 'text-status-hold-light dark:text-[#D17B84]'
        }`}
      >
        {delta >= 0 ? '+' : ''}
        {delta}% vs last month
      </p>
    ) : (
      sub && (
        <p className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
          {sub}
        </p>
      )
    )}
  </div>
);

const AdminDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi
      .getDashboard()
      .then(({ data: res }) => setData(res.data))
      .catch(() => setError('Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline"
            />
          ))}
        </div>
        <div className="h-44 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center text-[15px] text-status-hold-light dark:text-[#D17B84]">
        {error}
      </div>
    );
  }

  const { overview, escrowBreakdown, recentOrders, topSellers } = data;
  const breakdownEntries = Object.entries(escrowBreakdown || {});
  const totalEscrowCount = breakdownEntries.reduce((sum, [, count]) => sum + (count || 0), 0);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
            Admin dashboard
          </h1>
          <p className="font-mono tabular-nums text-[13px] text-ink-tertiary-light dark:text-ink-tertiary mt-1">
            {new Date().toLocaleDateString('en-BD', {
              weekday: 'long',
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button as={Link} to="/admin/users" variant="secondary" size="sm">
            Users
          </Button>
          <Button as={Link} to="/admin/orders" variant="primary" size="sm">
            Orders
          </Button>
        </div>
      </div>

      {/* Primary stat row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Platform GMV"
          value={`৳${overview.gmv.toLocaleString('en-BD')}`}
          sub="All time"
        />
        <StatCard
          label="Monthly revenue"
          value={`৳${overview.platformRevenue.toLocaleString('en-BD')}`}
          delta={overview.revenueChange}
          sub="This month"
        />
        <StatCard
          label="Total orders"
          value={overview.totalOrders.toLocaleString('en-BD')}
          sub={`${overview.ordersThisMonth} this month`}
        />
        <StatCard
          label="Users"
          value={overview.totalUsers.toLocaleString('en-BD')}
          sub={`+${overview.newUsersThisMonth} this month`}
        />
      </div>

      {/* Single stacked bar for Escrow Breakdown + secondary operational counts */}
      <section className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-5">
        <div className="flex items-baseline justify-between gap-4 flex-wrap">
          <h2 className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
            Escrow breakdown
          </h2>
          <div className="flex items-center gap-4 flex-wrap font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
            <span>{overview.activeProducts.toLocaleString('en-BD')} active listings</span>
            <span>{overview.disputedOrders.toLocaleString('en-BD')} open disputes</span>
            <span>{overview.blockedUsers.toLocaleString('en-BD')} blocked accounts</span>
          </div>
        </div>

        {totalEscrowCount > 0 ? (
          <>
            <div className="h-3 rounded-sm flex overflow-hidden bg-border-hairline-light dark:bg-border-hairline">
              {BREAKDOWN_META.map(({ key, label, barClass }) => {
                const count = escrowBreakdown?.[key] || 0;
                if (!count) return null;
                const pct = (count / totalEscrowCount) * 100;
                return (
                  <div
                    key={key}
                    style={{ width: `${pct}%` }}
                    className={`h-full ${barClass}`}
                    title={`${label}: ${count}`}
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px]">
              {BREAKDOWN_META.map(({ key, label, barClass }) => {
                const count = escrowBreakdown?.[key] || 0;
                return (
                  <div key={key} className="flex items-center gap-2">
                    <span aria-hidden="true" className={`w-2 h-2 rounded-full ${barClass}`} />
                    <span className="text-ink-secondary-light dark:text-ink-secondary">{label}</span>
                    <span className="font-mono tabular-nums font-medium text-ink-primary-light dark:text-ink-primary">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <p className="text-[14px] text-ink-secondary-light dark:text-ink-secondary">
            No escrow orders recorded yet
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Recent orders — Level 0 table */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-[24px]/[1.3] font-semibold text-ink-primary-light dark:text-ink-primary">
              Recent orders
            </h2>
            <Button as={Link} to="/admin/orders" variant="ghost" size="sm">
              View all
            </Button>
          </div>

          {recentOrders.length === 0 ? (
            <div className="py-10 text-center border-y border-border-hairline-light dark:border-border-hairline text-[14px] text-ink-secondary-light dark:text-ink-secondary">
              No recent orders
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-hairline-light dark:border-border-hairline text-[12px]/[1.4] font-semibold text-ink-secondary-light dark:text-ink-secondary">
                    <th className="py-3 pr-4">Order</th>
                    <th className="py-3 px-4">Counterparties</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 pl-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline-light dark:divide-border-hairline border-b border-border-hairline-light dark:border-border-hairline">
                  {recentOrders.map((order) => (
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
                      <td className="py-3.5 px-4 text-[13px] text-ink-secondary-light dark:text-ink-secondary max-w-[220px] truncate">
                        {order.buyer?.name || 'Buyer'} to{' '}
                        {order.seller?.sellerProfile?.shopName || order.seller?.name || 'Seller'}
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

        {/* Top sellers — Level 0 ranked list */}
        <section className="lg:col-span-5 space-y-4">
          <h2 className="text-[24px]/[1.3] font-semibold text-ink-primary-light dark:text-ink-primary">
            Top sellers
          </h2>

          {topSellers.length === 0 ? (
            <div className="py-10 text-center border-y border-border-hairline-light dark:border-border-hairline text-[14px] text-ink-secondary-light dark:text-ink-secondary">
              No sales recorded yet
            </div>
          ) : (
            <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
              {topSellers.map((seller, i) => (
                <Link
                  key={seller._id}
                  to={`/admin/users/${seller._id}`}
                  className="flex items-center gap-3.5 py-3.5 px-2 hover:bg-surface-light dark:hover:bg-surface transition-colors duration-150"
                >
                  <span className="font-mono tabular-nums text-[13px] font-semibold text-ink-tertiary-light dark:text-ink-tertiary w-5 shrink-0">
                    {i + 1}
                  </span>
                  <SellerAvatar seller={seller} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary truncate">
                      {seller.sellerProfile?.shopName || seller.name}
                    </p>
                    <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary truncate">
                      {seller.email}
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-0.5">
                    <p className="font-mono tabular-nums text-[13px] font-medium text-ink-primary-light dark:text-ink-primary">
                      {(seller.sellerProfile?.totalSales ?? 0).toLocaleString('en-BD')} sales
                    </p>
                    <p className="inline-flex items-center justify-end gap-1 font-mono tabular-nums text-[12px] text-ink-secondary-light dark:text-ink-secondary">
                      <Star
                        aria-hidden="true"
                        strokeWidth={1.5}
                        className="w-3.5 h-3.5 text-seal-light dark:text-seal fill-current"
                      />
                      <span>{seller.sellerProfile?.rating?.toFixed(1) || '0.0'}</span>
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default AdminDashboard;
