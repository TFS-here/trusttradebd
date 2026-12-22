import { useState, useEffect, useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { Download, MessageSquare, RefreshCw } from 'lucide-react';
import { orderApi } from '../../api/orderApi';
import { adminApi } from '../../api/adminApi';
import { useFeedback } from '../../context/FeedbackContext';
import { getSafeImageSrc } from '../../utils/safeUrl';
import EscrowTracker from '../../components/product/EscrowTracker';
import WriteReview from '../../components/review/WriteReview';
import OrderChat from '../../components/chat/OrderChat';
import CourierStatusTimeline from '../../components/courier/CourierStatusTimeline';
import DisputeForm from '../../components/courier/DisputeForm';
import Button from '../../components/ui/Button';
import { EscrowStatusBadge } from '../../components/ui/Badge';

const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const PartyAvatar = ({ party, displayName }) => {
  const [failed, setFailed] = useState(false);
  const safeAvatar = getSafeImageSrc(party?.avatar, null);

  if (safeAvatar && !failed) {
    return (
      <img
        src={safeAvatar}
        alt={displayName}
        onError={() => setFailed(true)}
        className="w-10 h-10 rounded-md object-cover border border-border-hairline-light dark:border-border-hairline shrink-0"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="w-10 h-10 rounded-md bg-canvas-light dark:bg-surface-raised border border-border-light dark:border-border text-[13px] font-semibold text-ink-primary-light dark:text-ink-primary flex items-center justify-center shrink-0"
    >
      {getInitials(displayName)}
    </span>
  );
};

const OrderDetail = ({ role = 'buyer' }) => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast, confirm } = useFeedback();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActLoad] = useState(false);
  const [downloading, setDownload] = useState(false);
  const [showDisputeForm, setShowDisputeForm] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const fetchOrder = useCallback(async () => {
    try {
      const { data } = await orderApi.getById(id);
      setOrder(data.data.order);
    } catch (err) {
      setError(err.response?.data?.message || 'Order not found');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  useEffect(() => {
    const paymentStatus = searchParams.get('payment');
    if (!paymentStatus) return;

    if (paymentStatus === 'success') {
      toast.success('Payment verified and locked in escrow');
      fetchOrder();
    } else if (paymentStatus === 'cancelled') {
      toast.info('Payment was cancelled');
    } else if (paymentStatus === 'failed') {
      toast.error('Payment failed before completion');
    }

    const next = new URLSearchParams(searchParams);
    next.delete('payment');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, toast, fetchOrder]);

  useEffect(() => {
    const syncLatest = () => {
      if (document.visibilityState === 'visible') {
        fetchOrder();
      }
    };
    window.addEventListener('focus', fetchOrder);
    document.addEventListener('visibilitychange', syncLatest);
    return () => {
      window.removeEventListener('focus', fetchOrder);
      document.removeEventListener('visibilitychange', syncLatest);
    };
  }, [fetchOrder]);

  useEffect(() => {
    if (!order || !['LOCKED', 'SHIPPED', 'DELIVERED'].includes(order.escrowStatus)) {
      return undefined;
    }
    const timer = setInterval(fetchOrder, 15000);
    return () => clearInterval(timer);
  }, [order, fetchOrder]);

  const handleAction = async (action) => {
    const total = order?.totalAmount ?? 0;

    if (action === 'cancel') {
      const ok = await confirm({
        title: 'Cancel this order',
        message: `৳${total.toLocaleString('en-BD')} will be refunded to your wallet immediately.`,
        confirmLabel: 'Cancel order',
        danger: true,
      });
      if (!ok) return;
    } else if (action === 'ship') {
      const ok = await confirm({
        title: 'Ship package via Pathao',
        message:
          'A Pathao consignment ID will be generated and the order status will move to Shipped.',
        confirmLabel: 'Ship package',
      });
      if (!ok) return;
    } else if (action === 'simulate_delivery') {
      const ok = await confirm({
        title: 'Simulate Pathao delivery',
        message:
          'Marks this order as Delivered and begins the 24-hour buyer inspection window (test environment only).',
        confirmLabel: 'Mark delivered',
      });
      if (!ok) return;
    }

    setActLoad(true);
    try {
      if (action === 'cancel') {
        const res = await orderApi.cancel(id);
        setOrder(res.data.data.order);
        toast.success(res.data.message || 'Order cancelled and refunded');
      } else if (action === 'ship') {
        const res = await orderApi.ship(id, { trackingNumber: '' });
        setOrder(res.data.data.order);
        toast.success(res.data.message || 'Order marked as shipped');
      } else if (action === 'simulate_delivery') {
        const { data: raw } = await adminApi.simulateStatus(id, 'Delivered');
        await fetchOrder();
        toast.success(raw.message || 'Delivery simulated');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Action failed');
    } finally {
      setActLoad(false);
    }
  };

  const handleDownloadReceipt = async () => {
    setDownload(true);
    try {
      const { data } = await orderApi.downloadReceipt(id);
      const blob = data instanceof Blob ? data : new Blob([data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TrustTrade-Receipt-${id.slice(-8).toUpperCase()}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error('Failed to generate receipt');
    } finally {
      setDownload(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="h-9 w-64 rounded-sm bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
        <div className="h-44 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-64 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
          <div className="lg:col-span-5 h-40 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 text-center">
        <p className="text-[15px] text-ink-secondary-light dark:text-ink-secondary">
          {error || 'Order not found'}
        </p>
      </div>
    );
  }

  const {
    escrowStatus,
    totalAmount,
    items,
    shippingAddress,
    seller,
    buyer,
    trackingNumber,
    escrowHistory,
    createdAt,
    platformFee,
    sellerReceives,
    courierStatus,
    courierStatusHistory,
    escrowReleaseDate,
  } = order;

  const isTerminal = ['RELEASED', 'REFUNDED', 'RETURNED'].includes(escrowStatus);
  const isShippedOrBeyond = [
    'SHIPPED',
    'DELIVERED',
    'ON_HOLD',
    'RELEASED',
    'REFUNDED',
    'RETURNED',
  ].includes(escrowStatus);

  const inspectionExpired = escrowReleaseDate
    ? new Date(escrowReleaseDate).getTime() <= Date.now()
    : false;
  const canRaiseDispute = role === 'buyer' && escrowStatus === 'DELIVERED' && !inspectionExpired;
  const showCourier =
    isShippedOrBeyond && (Boolean(courierStatus) || (courierStatusHistory?.length ?? 0) > 0);

  const counterparty = role === 'buyer' ? seller : buyer;
  const counterpartyName =
    role === 'buyer'
      ? counterparty?.sellerProfile?.shopName || counterparty?.name || 'Seller'
      : counterparty?.name || 'Buyer';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top header: #ID (mono) + Status badge + right-aligned actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-mono tabular-nums text-[28px] sm:text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
              #{order._id.slice(-8).toUpperCase()}
            </h1>
            <EscrowStatusBadge status={escrowStatus} />
          </div>
          <p className="font-mono tabular-nums text-[13px] text-ink-tertiary-light dark:text-ink-tertiary">
            Placed{' '}
            {new Date(createdAt).toLocaleDateString('en-BD', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="ghost"
            size="sm"
            onClick={fetchOrder}
            aria-label="Refresh order status"
            title="Refresh order status"
          >
            <RefreshCw aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleDownloadReceipt}
            loading={downloading}
          >
            {!downloading && <Download aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />}
            <span>{downloading ? 'Generating' : 'Receipt'}</span>
          </Button>

          {!isTerminal && role === 'buyer' && escrowStatus === 'LOCKED' && (
            <Button
              variant="danger"
              size="sm"
              loading={actionLoading}
              onClick={() => handleAction('cancel')}
            >
              Cancel order
            </Button>
          )}

          {!isTerminal && role === 'seller' && escrowStatus === 'LOCKED' && (
            <Button
              variant="primary"
              size="sm"
              loading={actionLoading}
              onClick={() => handleAction('ship')}
            >
              Ship package
            </Button>
          )}

          {canRaiseDispute && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => setShowDisputeForm(true)}
            >
              Raise a problem
            </Button>
          )}

          {!isTerminal && role === 'admin' && escrowStatus === 'SHIPPED' && (
            <Button
              variant="secondary"
              size="sm"
              loading={actionLoading}
              onClick={() => handleAction('simulate_delivery')}
            >
              Simulate delivery
            </Button>
          )}
        </div>
      </div>

      {/* Full-width unified Escrow Tracker + visually linked Courier Timeline */}
      <section className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md overflow-hidden">
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary">
              Escrow custody
            </h2>
            {escrowStatus === 'DELIVERED' && (
              <span className="text-[13px] text-ink-secondary-light dark:text-ink-secondary">
                {inspectionExpired
                  ? '24-hour inspection window closed'
                  : '24-hour inspection countdown active on Delivered'}
              </span>
            )}
          </div>

          <EscrowTracker
            status={escrowStatus}
            escrowHistory={escrowHistory}
            escrowReleaseDate={escrowReleaseDate}
            createdAt={createdAt}
          />
        </div>

        {showCourier && (
          <div className="border-t border-border-hairline-light dark:border-border-hairline p-5 sm:p-6">
            <CourierStatusTimeline
              courierStatus={courierStatus}
              courierStatusHistory={courierStatusHistory}
              trackingNumber={trackingNumber}
            />
          </div>
        )}
      </section>

      {/* Two-column below: itemized summary + shipping (left), counterparty card (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Itemized summary */}
          <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md overflow-hidden">
            <div className="px-5 py-4 border-b border-border-hairline-light dark:border-border-hairline flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-ink-primary-light dark:text-ink-primary">
                Items
              </h2>
              <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                {items.length} line{items.length !== 1 ? 's' : ''}
              </span>
            </div>

            <div className="divide-y divide-border-hairline-light dark:divide-border-hairline">
              {items.map((item, i) => (
                <div key={i} className="flex items-center gap-4 px-5 py-3.5">
                  <img
                    src={getSafeImageSrc(item.image)}
                    alt={item.title}
                    className="w-12 h-12 rounded-sm object-cover bg-canvas-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline shrink-0"
                    onError={(e) => {
                      e.target.src = '/placeholder-product.jpg';
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-medium text-ink-primary-light dark:text-ink-primary line-clamp-1">
                      {item.title}
                    </p>
                    <p className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary mt-0.5">
                      ৳{item.price.toLocaleString('en-BD')} × {item.quantity}
                    </p>
                  </div>
                  <p className="font-mono tabular-nums text-[14px] font-medium text-ink-primary-light dark:text-ink-primary shrink-0">
                    ৳{(item.price * item.quantity).toLocaleString('en-BD')}
                  </p>
                </div>
              ))}
            </div>

            <div className="px-5 py-4 border-t border-border-hairline-light dark:border-border-hairline space-y-2">
              <div className="flex justify-between text-[13px] text-ink-secondary-light dark:text-ink-secondary">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">৳{totalAmount.toLocaleString('en-BD')}</span>
              </div>
              {escrowStatus === 'RELEASED' && (
                <>
                  <div className="flex justify-between text-[13px] text-ink-tertiary-light dark:text-ink-tertiary">
                    <span>Platform fee (2.5%)</span>
                    <span className="font-mono tabular-nums">
                      −৳{platformFee?.toLocaleString('en-BD')}
                    </span>
                  </div>
                  <div className="flex justify-between text-[13px] font-medium text-brand-light-500 dark:text-brand-400 pt-1 border-t border-border-hairline-light dark:border-border-hairline">
                    <span>Seller received</span>
                    <span className="font-mono tabular-nums">
                      ৳{sellerReceives?.toLocaleString('en-BD')}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between items-baseline pt-2 border-t border-border-hairline-light dark:border-border-hairline">
                <span className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary">
                  Total paid
                </span>
                <span className="font-mono tabular-nums text-[18px] font-semibold text-ink-primary-light dark:text-ink-primary">
                  ৳{totalAmount.toLocaleString('en-BD')}
                </span>
              </div>
            </div>
          </div>

          {/* Shipping address */}
          <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-5 space-y-2">
            <h2 className="text-[16px] font-semibold text-ink-primary-light dark:text-ink-primary">
              Shipping address
            </h2>
            <div className="text-[14px]/[1.6] text-ink-secondary-light dark:text-ink-secondary">
              <p className="font-medium text-ink-primary-light dark:text-ink-primary">
                {shippingAddress.fullName}
              </p>
              <p>{shippingAddress.address}</p>
              <p>
                {shippingAddress.city}
                {shippingAddress.district ? `, ${shippingAddress.district}` : ''}
                {shippingAddress.postalCode ? ` ${shippingAddress.postalCode}` : ''}
              </p>
              <p className="font-mono tabular-nums text-[13px] pt-0.5">{shippingAddress.phone}</p>
            </div>
          </div>

          {/* Write review (eligible buyers after delivery/release) */}
          {role === 'buyer' && order && (
            <WriteReview orderId={order._id} onSubmitted={fetchOrder} />
          )}
        </div>

        {/* Counterparty card */}
        <aside className="lg:col-span-5">
          {counterparty && (
            <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-5 space-y-4">
              <h2 className="text-[16px] font-semibold text-ink-primary-light dark:text-ink-primary">
                {role === 'buyer' ? 'Seller' : 'Buyer'}
              </h2>
              <div className="flex items-center gap-3">
                <PartyAvatar party={counterparty} displayName={counterpartyName} />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-ink-primary-light dark:text-ink-primary truncate">
                    {counterpartyName}
                  </p>
                  <p className="text-[13px] text-ink-tertiary-light dark:text-ink-tertiary truncate">
                    {counterparty.email}
                  </p>
                </div>
              </div>
              {role !== 'admin' && (
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => setChatOpen(true)}
                >
                  <MessageSquare aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
                  <span>Message</span>
                </Button>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Dispute modal */}
      <AnimatePresence>
        {showDisputeForm && (
          <DisputeForm
            orderId={id}
            onSuccess={() => {
              setShowDisputeForm(false);
              toast.success('Dispute submitted and escrow placed on hold');
              fetchOrder();
            }}
            onCancel={() => setShowDisputeForm(false)}
          />
        )}
      </AnimatePresence>

      {/* OrderChat Level 2 right-side drawer */}
      {role !== 'admin' && (
        <OrderChat
          orderId={id}
          open={chatOpen}
          onOpenChange={setChatOpen}
          showFloatingButton
        />
      )}
    </div>
  );
};

export default OrderDetail;
