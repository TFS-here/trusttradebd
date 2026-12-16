import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { orderApi } from '../../api/orderApi';
import { EscrowStatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';

const StatCard = ({ label, value, mono = true }) => (
  <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-5 space-y-1.5">
    <p className="text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary">
      {label}
    </p>
    <p
      className={`text-[28px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary ${
        mono ? 'font-mono tabular-nums' : ''
      }`}
    >
      {value}
    </p>
  </div>
);

const SellerAnalytics = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    orderApi
      .getSellerAnalytics()
      .then((res) => setData(res.data.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load analytics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline"
            />
          ))}
        </div>
        <div className="h-64 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 text-center">
        <p className="text-[15px] text-status-hold-light dark:text-[#D17B84]">{error}</p>
      </div>
    );
  }

  const { analytics, recentOrders } = data;
  const { totalOrders, completedOrders, pendingOrders, totalRevenue } = analytics;
  const otherOrders = Math.max(0, totalOrders - completedOrders - pendingOrders);

  const completedPct = totalOrders ? (completedOrders / totalOrders) * 100 : 0;
  const pendingPct = totalOrders ? (pendingOrders / totalOrders) * 100 : 0;
  const otherPct = totalOrders ? Math.max(0, 100 - completedPct - pendingPct) : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
            Seller dashboard
          </h1>
          <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary mt-1">
            Net revenue, escrow status mix, and recent incoming orders
          </p>
        </div>
        <Button as={Link} to="/seller/products/new" variant="primary" size="sm">
          New product
        </Button>
      </div>

      {/* Stat row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Revenue (net of fee)"
          value={`৳${totalRevenue.toLocaleString('en-BD')}`}
        />
        <StatCard label="Total orders" value={totalOrders.toLocaleString('en-BD')} />
        <StatCard label="Completed" value={completedOrders.toLocaleString('en-BD')} />
        <StatCard label="Pending" value={pendingOrders.toLocaleString('en-BD')} />
      </div>

      {/* Single horizontal stacked order-status bar */}
      <section className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-4">
        <div className="flex items-baseline justify-between gap-4 flex-wrap">
          <h2 className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
            Order status breakdown
          </h2>
          <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
            {totalOrders.toLocaleString('en-BD')} total
          </span>
        </div>

        {totalOrders > 0 ? (
          <>
            <div className="h-3 rounded-sm flex overflow-hidden bg-border-hairline-light dark:bg-border-hairline">
              {completedPct > 0 && (
                <div
                  style={{ width: `${completedPct}%` }}
                  className="h-full bg-brand-light-500 dark:bg-brand-500"
                  title={`Completed: ${completedOrders}`}
                />
              )}
              {pendingPct > 0 && (
                <div
                  style={{ width: `${pendingPct}%` }}
                  className="h-full bg-seal-light dark:bg-seal"
                  title={`Pending: ${pendingOrders}`}
                />
              )}
              {otherPct > 0 && (
                <div
                  style={{ width: `${otherPct}%` }}
                  className="h-full bg-status-hold-light dark:bg-status-hold"
                  title={`Disputed / Refunded: ${otherOrders}`}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px]">
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="w-2 h-2 rounded-full bg-brand-light-500 dark:bg-brand-500" />
                <span className="text-ink-secondary-light dark:text-ink-secondary">Completed</span>
                <span className="font-mono tabular-nums font-medium text-ink-primary-light dark:text-ink-primary">
                  {completedOrders}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="w-2 h-2 rounded-full bg-seal-light dark:bg-seal" />
                <span className="text-ink-secondary-light dark:text-ink-secondary">Pending</span>
                <span className="font-mono tabular-nums font-medium text-ink-primary-light dark:text-ink-primary">
                  {pendingOrders}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="w-2 h-2 rounded-full bg-status-hold-light dark:bg-status-hold" />
                <span className="text-ink-secondary-light dark:text-ink-secondary">Disputed or refunded</span>
                <span className="font-mono tabular-nums font-medium text-ink-primary-light dark:text-ink-primary">
                  {otherOrders}
                </span>
              </div>
            </div>
          </>
        ) : (
          <p className="text-[14px] text-ink-secondary-light dark:text-ink-secondary">
            No orders received yet
          </p>
        )}
      </section>

      {/* Recent orders — Level 0 table */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-[24px]/[1.3] font-semibold text-ink-primary-light dark:text-ink-primary">
            Recent orders
          </h2>
          <Button as={Link} to="/seller/orders" variant="ghost" size="sm">
            View all
          </Button>
        </div>

        {recentOrders.length === 0 ? (
          <div className="py-10 text-center border-y border-border-hairline-light dark:border-border-hairline text-[14px] text-ink-secondary-light dark:text-ink-secondary">
            No recent orders to show
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-hairline-light dark:border-border-hairline text-[12px]/[1.4] font-semibold text-ink-secondary-light dark:text-ink-secondary">
                  <th className="py-3 pr-4">Order</th>
                  <th className="py-3 px-4">Buyer</th>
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
                        to={`/seller/orders/${order._id}`}
                        className="font-mono tabular-nums text-[13px] font-semibold text-ink-primary-light dark:text-ink-primary hover:text-brand-light-500 dark:hover:text-brand-400 transition-colors duration-150"
                      >
                        #{order._id.slice(-8).toUpperCase()}
                      </Link>
                    </td>
                    <td className="py-3.5 px-4 text-[14px] text-ink-secondary-light dark:text-ink-secondary">
                      {order.buyer?.name || 'Buyer'}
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
    </div>
  );
};

export default SellerAnalytics;
