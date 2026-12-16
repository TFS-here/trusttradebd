import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { useFeedback } from '../../context/FeedbackContext';
import { CourierStatusBadge, EscrowStatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';

const SIMULATE_STATUS_OPTIONS = [
  { value: 'Pickup_Requested', label: 'Pickup requested' },
  { value: 'On_The_Way', label: 'In transit' },
  { value: 'Delivered', label: 'Delivered (starts 24h buyer inspection)' },
  { value: 'Partial_Delivery', label: 'Partial delivery' },
  { value: 'Return_In_Transit', label: 'Returning' },
  { value: 'Returned', label: 'Returned to seller' },
];

const ACTION_CONFIG = {
  hold: {
    title: 'Place order on hold',
    btn: 'Hold order',
    variant: 'danger',
    required: true,
  },
  release: {
    title: 'Release funds to seller',
    btn: 'Release funds',
    variant: 'primary',
    required: false,
  },
  refund: {
    title: 'Refund order to buyer',
    btn: 'Issue refund',
    variant: 'danger',
    required: true,
  },
  simulate_delivery: {
    title: 'Simulate courier status',
    btn: 'Update status',
    variant: 'primary',
    required: false,
  },
};

const ActionModal = ({ order, action, onConfirm, onCancel }) => {
  const [note, setNote] = useState('');
  const [simStatus, setSimStatus] = useState(
    order?.courierStatus === 'In Transit' ? 'Delivered' : 'On_The_Way'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const cfg = ACTION_CONFIG[action];
  const isSimulate = action === 'simulate_delivery';

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [loading, onCancel]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (cfg.required && !note.trim()) {
      setError('Enter an admin note before confirming this action');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await onConfirm(isSimulate ? simStatus : note.trim());
    } catch (err) {
      setError(err.response?.data?.message || 'Action failed');
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-order-modal-title"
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
          <div>
            <h2
              id="admin-order-modal-title"
              className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary"
            >
              {cfg.title}
            </h2>
            <p className="font-mono tabular-nums text-[13px] text-ink-secondary-light dark:text-ink-secondary mt-0.5">
              #{order?._id.slice(-8).toUpperCase()} — ৳{order?.totalAmount?.toLocaleString('en-BD')}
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

        {action === 'release' && (
          <p className="border-l-2 border-brand-light-500 dark:border-brand-500 pl-3 text-[13px] text-ink-secondary-light dark:text-ink-secondary">
            <span className="font-mono tabular-nums text-ink-primary-light dark:text-ink-primary font-medium">
              ৳{((order?.totalAmount || 0) * 0.975).toFixed(2)}
            </span>{' '}
            will be credited to the seller wallet after the 2.5% fee.
          </p>
        )}

        {action === 'refund' && (
          <p className="border-l-2 border-status-hold-light dark:border-status-hold pl-3 text-[13px] text-ink-secondary-light dark:text-ink-secondary">
            Full{' '}
            <span className="font-mono tabular-nums text-ink-primary-light dark:text-ink-primary font-medium">
              ৳{order?.totalAmount?.toLocaleString('en-BD')}
            </span>{' '}
            will be returned to the buyer wallet.
          </p>
        )}

        {isSimulate ? (
          <div>
            <label
              htmlFor="admin-sim-status"
              className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
            >
              Courier status (visible to buyer)
            </label>
            <select
              id="admin-sim-status"
              value={simStatus}
              onChange={(e) => setSimStatus(e.target.value)}
              className="w-full rounded-sm px-3 py-2.5 text-[14px] bg-surface-light dark:bg-surface border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary focus:outline-none focus:border-brand-400"
            >
              {SIMULATE_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {order?.escrowStatus === 'LOCKED' && (
              <p className="mt-2 text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                Order is currently Locked — this bypasses seller courier dispatch and marks it Shipped automatically.
              </p>
            )}
          </div>
        ) : (
          <div>
            <label
              htmlFor="admin-order-note"
              className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
            >
              Admin notes {cfg.required ? '(required)' : '(optional)'}
            </label>
            <textarea
              id="admin-order-note"
              autoFocus
              rows={3}
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                if (error) setError('');
              }}
              placeholder={
                cfg.required ? 'Document the decision or evidence reference' : 'Optional audit note'
              }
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
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant={cfg.variant} loading={loading}>
            {cfg.btn}
          </Button>
        </div>
      </motion.form>
    </div>
  );
};

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'LOCKED', label: 'In escrow' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'RELEASED', label: 'Released' },
  { value: 'ON_HOLD', label: 'Under dispute' },
  { value: 'REFUNDED', label: 'Refunded' },
];

const AdminOrders = () => {
  const { toast } = useFeedback();
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (statusFilter) params.status = statusFilter;
      const { data } = await adminApi.getOrders(params);
      setOrders(data.data.orders);
      setPagination(data.data.pagination);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleAction = async (note) => {
    const { action, order } = modal;
    let res;
    if (action === 'hold') {
      res = await adminApi.holdOrder(order._id, note);
    } else if (action === 'release') {
      res = await adminApi.releaseOrder(order._id, note);
    } else if (action === 'refund') {
      res = await adminApi.refundOrder(order._id, note);
    } else if (action === 'simulate_delivery') {
      const simRes = await adminApi.simulateStatus(order._id, note);
      const updatedOrder = simRes.data.data?.order;
      if (updatedOrder) {
        setOrders((p) => p.map((o) => (o._id === updatedOrder._id ? updatedOrder : o)));
      } else {
        await fetchOrders();
      }
      setModal(null);
      toast.success(simRes.data.message || 'Courier status simulated');
      return;
    }

    const updated = res.data.data.order;
    setOrders((p) => p.map((o) => (o._id === updated._id ? updated : o)));
    setModal(null);
    toast.success(
      action === 'hold'
        ? 'Order placed on hold'
        : action === 'release'
        ? 'Funds released to seller'
        : 'Order refunded to buyer'
    );
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
          Orders
        </h1>
        {pagination && (
          <p className="font-mono tabular-nums text-[13px] text-ink-tertiary-light dark:text-ink-tertiary mt-1">
            {pagination.total.toLocaleString('en-BD')} orders
          </p>
        )}
      </div>

      {/* Underline filter tabs */}
      <div
        role="tablist"
        aria-label="Filter orders by status"
        className="flex items-center gap-6 overflow-x-auto border-b border-border-hairline-light dark:border-border-hairline"
      >
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.value;
          return (
            <button
              key={tab.value || 'all'}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setStatusFilter(tab.value);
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

      {/* Level 0 Orders Table */}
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
        ) : orders.length === 0 ? (
          <div className="py-12 text-center border-b border-border-hairline-light dark:border-border-hairline text-[14px] text-ink-secondary-light dark:text-ink-secondary">
            No orders match this status
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-hairline-light dark:border-border-hairline text-[12px]/[1.4] font-semibold text-ink-secondary-light dark:text-ink-secondary">
                <th className="py-3 pr-4">Order</th>
                <th className="py-3 px-4">Items and parties</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 pl-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline-light dark:divide-border-hairline border-b border-border-hairline-light dark:border-border-hairline">
              {orders.map((order) => {
                const isActionable = !['RELEASED', 'REFUNDED', 'RETURNED'].includes(
                  order.escrowStatus
                );
                const isOnHold = order.escrowStatus === 'ON_HOLD';

                return (
                  <tr
                    key={order._id}
                    className="hover:bg-surface-light dark:hover:bg-surface transition-colors duration-150"
                  >
                    <td className="py-3.5 pr-4 whitespace-nowrap align-top">
                      <Link
                        to={`/orders/${order._id}`}
                        className="font-mono tabular-nums text-[13px] font-semibold text-ink-primary-light dark:text-ink-primary hover:text-brand-light-500 dark:hover:text-brand-400"
                      >
                        #{order._id.slice(-8).toUpperCase()}
                      </Link>
                    </td>
                    <td className="py-3.5 px-4 max-w-md">
                      {order.items?.length > 0 && (
                        <p className="text-[14px] font-medium text-ink-primary-light dark:text-ink-primary truncate">
                          {order.items.map((item, idx) => (
                            <span key={idx}>
                              <Link
                                to={`/products/${item.product}`}
                                className="hover:text-brand-light-500 dark:hover:text-brand-400"
                              >
                                {item.title}
                              </Link>
                              {idx < order.items.length - 1 ? ', ' : ''}
                            </span>
                          ))}
                        </p>
                      )}
                      <p className="text-[12px] text-ink-secondary-light dark:text-ink-secondary truncate mt-0.5">
                        {order.buyer?.name || 'Buyer'} to{' '}
                        {order.seller?.sellerProfile?.shopName || order.seller?.name || 'Seller'}
                      </p>
                      {order.disputeNote && (
                        <p className="text-[12px] text-status-hold-light dark:text-[#D17B84] truncate mt-0.5">
                          Note: {order.disputeNote}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap align-top">
                      <div className="flex flex-col items-start gap-1">
                        <EscrowStatusBadge status={order.escrowStatus} />
                        <CourierStatusBadge status={order.courierStatus} />
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[14px] font-medium text-ink-primary-light dark:text-ink-primary whitespace-nowrap align-top">
                      ৳{order.totalAmount.toLocaleString('en-BD')}
                    </td>
                    <td className="py-3.5 pl-4 text-right whitespace-nowrap align-top">
                      {isActionable ? (
                        <div className="inline-flex items-center gap-1">
                          {['LOCKED', 'SHIPPED'].includes(order.escrowStatus) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setModal({ action: 'simulate_delivery', order })}
                            >
                              Simulate
                            </Button>
                          )}
                          {!isOnHold && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setModal({ action: 'hold', order })}
                            >
                              Hold
                            </Button>
                          )}
                          {isOnHold && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setModal({ action: 'release', order })}
                              >
                                Release
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setModal({ action: 'refund', order })}
                                className="text-status-hold-light dark:text-[#D17B84]"
                              >
                                Refund
                              </Button>
                            </>
                          )}
                        </div>
                      ) : (
                        <Button as={Link} to={`/orders/${order._id}`} variant="ghost" size="sm">
                          View
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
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
          <ActionModal
            order={modal.order}
            action={modal.action}
            onConfirm={handleAction}
            onCancel={() => setModal(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminOrders;
