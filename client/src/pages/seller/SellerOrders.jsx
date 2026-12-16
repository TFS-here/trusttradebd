import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Inbox } from 'lucide-react';
import { orderApi } from '../../api/orderApi';
import Button from '../../components/ui/Button';
import { EscrowStatusBadge } from '../../components/ui/Badge';

const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'LOCKED', label: 'In escrow' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'RELEASED', label: 'Released' },
  { value: 'ON_HOLD', label: 'Under dispute' },
  { value: 'REFUNDED', label: 'Refunded' },
];

const SellerOrders = () => {
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (statusFilter) params.status = statusFilter;
      const { data } = await orderApi.getAll(params);
      setOrders(data.data.orders);
      setPagination(data.data.pagination);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
          Incoming orders
        </h1>
        {pagination && (
          <p className="font-mono tabular-nums text-[13px] text-ink-tertiary-light dark:text-ink-tertiary mt-1">
            {pagination.total.toLocaleString('en-BD')} orders
          </p>
        )}
      </div>

      {/* Plain underline status filter tabs */}
      <div
        role="tablist"
        aria-label="Filter orders by escrow status"
        className="flex items-center gap-6 overflow-x-auto border-b border-border-hairline-light dark:border-border-hairline"
      >
        {STATUS_FILTERS.map((s) => {
          const active = statusFilter === s.value;
          return (
            <button
              key={s.value || 'all'}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setStatus(s.value);
                setPage(1);
              }}
              className={`relative shrink-0 py-3 text-[14px] font-medium transition-colors duration-150 ${
                active
                  ? 'text-ink-primary-light dark:text-ink-primary'
                  : 'text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary'
              }`}
            >
              <span>{s.label}</span>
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

      {/* Level 0 Orders Table */}
      {loading ? (
        <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="py-4 flex justify-between gap-4">
              <div className="h-4 w-40 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
              <div className="h-4 w-24 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
            </div>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="py-16 text-center border border-border-hairline-light dark:border-border-hairline rounded-md bg-surface-light dark:bg-surface space-y-3">
          <div className="w-10 h-10 rounded-md border border-border-light dark:border-border mx-auto flex items-center justify-center">
            <Inbox
              aria-hidden="true"
              strokeWidth={1.5}
              className="w-5 h-5 text-ink-tertiary-light dark:text-ink-tertiary"
            />
          </div>
          <p className="text-[14px] text-ink-secondary-light dark:text-ink-secondary">
            No orders match this status
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-hairline-light dark:border-border-hairline text-[12px]/[1.4] font-semibold text-ink-secondary-light dark:text-ink-secondary">
                <th className="py-3 pr-4">Order</th>
                <th className="py-3 px-4">Buyer</th>
                <th className="py-3 px-4">Items</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 pl-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline-light dark:divide-border-hairline border-b border-border-hairline-light dark:border-border-hairline">
              {orders.map((order) => (
                <tr
                  key={order._id}
                  className="hover:bg-surface-light dark:hover:bg-surface transition-colors duration-150"
                >
                  <td className="py-3.5 pr-4 font-mono tabular-nums text-[13px] font-semibold text-ink-primary-light dark:text-ink-primary whitespace-nowrap">
                    #{order._id.slice(-8).toUpperCase()}
                  </td>
                  <td className="py-3.5 px-4 text-[14px] text-ink-secondary-light dark:text-ink-secondary">
                    {order.buyer?.name || 'Buyer'}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-[13px] text-ink-secondary-light dark:text-ink-secondary whitespace-nowrap">
                    {order.items.length}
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
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[14px] font-medium text-ink-primary-light dark:text-ink-primary whitespace-nowrap">
                    ৳{order.totalAmount.toLocaleString('en-BD')}
                  </td>
                  <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                    <Button
                      as={Link}
                      to={`/seller/orders/${order._id}`}
                      variant={order.escrowStatus === 'LOCKED' ? 'primary' : 'ghost'}
                      size="sm"
                    >
                      {order.escrowStatus === 'LOCKED' ? 'Ship package' : 'View'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pagination && pagination.pages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={!pagination.hasPrev}
          >
            Previous
          </Button>
          <span className="font-mono tabular-nums text-[13px] text-ink-secondary-light dark:text-ink-secondary">
            Page {pagination.page} of {pagination.pages}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
            disabled={!pagination.hasNext}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
};

export default SellerOrders;
