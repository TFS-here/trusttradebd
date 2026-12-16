import { useState, useEffect, useCallback, useRef } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { useFeedback } from '../../context/FeedbackContext';
import Badge, { CourierStatusBadge, EscrowStatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';

const PRIMARY_STEPS = [
  { key: 'Pickup_Requested', step: 1, label: 'Pickup requested', match: 'Pickup Requested', hint: 'Courier assigned' },
  { key: 'On_The_Way', step: 2, label: 'In transit', match: 'In Transit', hint: 'Parcel on the way' },
  { key: 'Delivered', step: 3, label: 'Delivered', match: 'Delivered', hint: 'Starts 24h window' },
];

const EXCEPTION_STATUSES = [
  { key: 'Partial_Delivery', label: 'Partial delivery', match: 'Partial Delivery' },
  { key: 'Return_In_Transit', label: 'Returning', match: 'Returning' },
  { key: 'Returned', label: 'Returned to seller', match: 'Returned to Seller' },
];

const FILTER_TABS = [
  { value: 'ACTIVE', label: 'Shipped & locked' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'LOCKED', label: 'Awaiting dispatch' },
  { value: 'DELIVERED', label: 'Delivered' },
];

const AdminSimulator = () => {
  const { toast } = useFeedback();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [busyKey, setBusyKey] = useState('');
  const [tab, setTab] = useState('ACTIVE');
  const detailRef = useRef(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const statusParam = tab === 'ACTIVE' ? 'LOCKED,SHIPPED' : tab;
      const { data } = await adminApi.getOrders({ status: statusParam, limit: 50 });
      const list = data.data.orders || [];
      setOrders(list);
      setSelectedId((prev) => (prev && list.some((o) => o._id === prev) ? prev : list[0]?._id || null));
    } catch {
      toast.error('Failed to load orders for simulation');
    } finally {
      setLoading(false);
    }
  }, [tab, toast]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleSelectOrder = (orderId) => {
    setSelectedId(orderId);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      requestAnimationFrame(() => {
        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  };

  const handleSimulate = async (orderId, status) => {
    const key = `${orderId}:${status}`;
    setBusyKey(key);
    try {
      const { data } = await adminApi.simulateStatus(orderId, status);
      const updated = data.data?.order;
      if (updated) {
        setOrders((prev) => {
          const next = prev
            .map((o) => (o._id === updated._id ? updated : o))
            .filter((o) => (tab === 'ACTIVE' ? ['LOCKED', 'SHIPPED'].includes(o.escrowStatus) : o.escrowStatus === tab));
          if (!next.some((o) => o._id === selectedId)) {
            setSelectedId(next[0]?._id || null);
          }
          return next;
        });
      } else {
        await fetchOrders();
      }
      toast.success(data.message || `Updated courier status to ${status}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Simulation failed');
    } finally {
      setBusyKey('');
    }
  };

  const selectedOrder = orders.find((o) => o._id === selectedId) || orders[0] || null;
  const canSimulate = selectedOrder ? ['LOCKED', 'SHIPPED'].includes(selectedOrder.escrowStatus) : false;
  const activeStepIndex = selectedOrder
    ? PRIMARY_STEPS.findIndex((s) => s.match === selectedOrder.courierStatus)
    : -1;
  const eventHistory = selectedOrder?.courierStatusHistory ? [...selectedOrder.courierStatusHistory].reverse() : [];

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      {/* Calm Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
              Courier simulator
            </h1>
            <Badge variant="seal">Test mode</Badge>
          </div>
          <p className="text-[14px] text-ink-secondary-light dark:text-ink-secondary">
            Select an order on the left and emit a courier status on the right — buyer tracking updates immediately.
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={fetchOrders} loading={loading}>
          {!loading && <RefreshCw aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />}
          <span>Refresh</span>
        </Button>
      </div>

      {/* Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter simulation orders"
        className="flex items-center gap-6 overflow-x-auto border-b border-border-hairline-light dark:border-border-hairline"
      >
        {FILTER_TABS.map((t) => {
          const active = tab === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.value)}
              className={`relative shrink-0 py-3 text-[14px] font-medium transition-colors duration-150 ${
                active
                  ? 'text-ink-primary-light dark:text-ink-primary'
                  : 'text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary'
              }`}
            >
              <span>{t.label}</span>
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

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 h-72 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
          <div className="lg:col-span-7 h-72 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
        </div>
      ) : orders.length === 0 ? (
        <div className="py-16 text-center border border-border-hairline-light dark:border-border-hairline rounded-md bg-surface-light dark:bg-surface">
          <p className="text-[15px] font-medium text-ink-primary-light dark:text-ink-primary">
            No orders in this filter
          </p>
          <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary mt-1">
            Place a buyer order or switch tabs to test courier status simulation
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Pane: Clean Order Selector List */}
          <div className="lg:col-span-5 bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-border-hairline-light dark:border-border-hairline flex items-center justify-between">
              <span className="text-[13px] font-semibold text-ink-primary-light dark:text-ink-primary">
                Orders
              </span>
              <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                {orders.length}
              </span>
            </div>

            <div className="divide-y divide-border-hairline-light dark:divide-border-hairline max-h-[520px] overflow-y-auto">
              {orders.map((order) => {
                const isSelected = selectedOrder?._id === order._id;
                return (
                  <button
                    key={order._id}
                    type="button"
                    onClick={() => handleSelectOrder(order._id)}
                    className={`w-full text-left px-4 py-3.5 border-l-[3px] transition-colors duration-150 ${
                      isSelected
                        ? 'border-l-brand-light-500 dark:border-l-brand-500 bg-canvas-light/80 dark:bg-surface-raised'
                        : 'border-l-transparent hover:bg-canvas-light/40 dark:hover:bg-surface-raised/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono tabular-nums text-[13px] font-semibold text-ink-primary-light dark:text-ink-primary">
                        #{order._id.slice(-8).toUpperCase()}
                      </span>
                      <span className="font-mono tabular-nums text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary">
                        ৳{order.totalAmount?.toLocaleString('en-BD')}
                      </span>
                    </div>

                    <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary truncate mt-1">
                      {order.items?.[0]?.title || 'Order'}
                      {order.buyer?.name ? ` · ${order.buyer.name}` : ''}
                    </p>

                    <div className="flex items-center gap-1.5 flex-wrap mt-2">
                      <EscrowStatusBadge status={order.escrowStatus} />
                      <CourierStatusBadge status={order.courierStatus} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Pane: Focused Controller for Selected Order */}
          {selectedOrder && (
            <div
              ref={detailRef}
              className="lg:col-span-7 bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-5 sm:p-6 space-y-6"
            >
              {/* Selected order summary */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-border-hairline-light dark:border-border-hairline">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="font-mono tabular-nums text-[18px] font-semibold text-ink-primary-light dark:text-ink-primary">
                      #{selectedOrder._id.slice(-8).toUpperCase()}
                    </h2>
                    <EscrowStatusBadge status={selectedOrder.escrowStatus} />
                    <CourierStatusBadge status={selectedOrder.courierStatus} />
                  </div>
                  <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary truncate">
                    {selectedOrder.items?.[0]?.title || 'Order'}
                    {selectedOrder.buyer?.name ? ` · Buyer: ${selectedOrder.buyer.name}` : ''}
                  </p>
                  {selectedOrder.trackingNumber && (
                    <p className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                      Tracking: {selectedOrder.trackingNumber}
                    </p>
                  )}
                </div>

                <p className="font-mono tabular-nums text-[18px] font-semibold text-brand-light-500 dark:text-brand-400 shrink-0">
                  ৳{selectedOrder.totalAmount?.toLocaleString('en-BD')}
                </p>
              </div>

              {/* Primary 3-step progression */}
              {canSimulate ? (
                <div className="space-y-5">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="text-[13px] font-semibold text-ink-primary-light dark:text-ink-primary">
                        Delivery progression
                      </h3>
                      {selectedOrder.escrowStatus === 'LOCKED' && (
                        <span className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                          Auto-dispatches Locked orders on click
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {PRIMARY_STEPS.map((s, idx) => {
                        const isActive = selectedOrder.courierStatus === s.match;
                        const isDone =
                          selectedOrder.courierStatus === 'Delivered' ||
                          (activeStepIndex > idx && activeStepIndex !== -1);
                        const isBusy = busyKey === `${selectedOrder._id}:${s.key}`;
                        const anyBusy = busyKey.startsWith(`${selectedOrder._id}:`);

                        return (
                          <button
                            key={s.key}
                            type="button"
                            disabled={anyBusy}
                            onClick={() => handleSimulate(selectedOrder._id, s.key)}
                            className={`text-left rounded-md p-3.5 border transition-colors duration-150 disabled:opacity-50 ${
                              isActive
                                ? 'border-brand-light-500 dark:border-brand-500 bg-brand-light-500/10 dark:bg-brand-500/10'
                                : 'border-border-light dark:border-border bg-canvas-light/40 dark:bg-surface-raised/60 hover:border-brand-400'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono tabular-nums text-[12px] font-semibold text-ink-tertiary-light dark:text-ink-tertiary">
                                Step {s.step}
                              </span>
                              {isBusy ? (
                                <span
                                  aria-hidden="true"
                                  className="w-3.5 h-3.5 rounded-full border-2 border-brand-500 border-t-transparent animate-spin"
                                />
                              ) : isActive || isDone ? (
                                <span
                                  className={`w-4 h-4 rounded-full flex items-center justify-center ${
                                    isActive
                                      ? 'bg-brand-light-500 dark:bg-brand-500 text-ink-primary'
                                      : 'bg-brand-light-500/20 dark:bg-brand-500/20 text-brand-light-500 dark:text-brand-400'
                                  }`}
                                >
                                  <Check aria-hidden="true" className="w-2.5 h-2.5" strokeWidth={2.5} />
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-1.5 text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary">
                              {s.label}
                            </p>
                            <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary mt-0.5">
                              {s.hint}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Exception statuses */}
                  <div className="pt-4 border-t border-border-hairline-light dark:border-border-hairline space-y-2.5">
                    <h3 className="text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary">
                      Exception statuses
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {EXCEPTION_STATUSES.map((ex) => {
                        const isActive = selectedOrder.courierStatus === ex.match;
                        const isBusy = busyKey === `${selectedOrder._id}:${ex.key}`;
                        const anyBusy = busyKey.startsWith(`${selectedOrder._id}:`);

                        return (
                          <Button
                            key={ex.key}
                            variant={isActive ? 'danger' : 'secondary'}
                            size="sm"
                            loading={isBusy}
                            disabled={anyBusy}
                            onClick={() => handleSimulate(selectedOrder._id, ex.key)}
                          >
                            {ex.label}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-md bg-canvas-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline px-4 py-3 text-[13px] text-ink-secondary-light dark:text-ink-secondary">
                  Delivered — 24-hour buyer inspection window active. No further courier simulation needed.
                </div>
              )}

              {/* Event Log */}
              <div className="pt-4 border-t border-border-hairline-light dark:border-border-hairline space-y-2.5">
                <h3 className="text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary">
                  Courier event log ({eventHistory.length})
                </h3>
                {eventHistory.length === 0 ? (
                  <p className="text-[13px] text-ink-tertiary-light dark:text-ink-tertiary">
                    No courier events emitted yet for this order
                  </p>
                ) : (
                  <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
                    {eventHistory.slice(0, 6).map((evt, idx) => (
                      <div key={idx} className="py-2 flex items-center justify-between gap-4 text-[13px]">
                        <span className="font-medium text-ink-primary-light dark:text-ink-primary">
                          {evt.status}
                        </span>
                        <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary shrink-0">
                          {new Date(evt.timestamp).toLocaleString('en-BD', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false,
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminSimulator;
