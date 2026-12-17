import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  MapPin,
  MessageSquare,
  Package,
  RefreshCw,
  Truck,
  XCircle,
} from 'lucide-react-native';
import { API_BASE_URL, orderApi, type ApiAxiosError } from '@/api';
import { CourierStatusTimeline } from '@/components/order/CourierStatusTimeline';
import { DisputeModal } from '@/components/order/DisputeModal';
import { EscrowTracker } from '@/components/order/EscrowTracker';
import { OrderChatModal } from '@/components/order/OrderChatModal';
import { WriteReview } from '@/components/review/WriteReview';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { useFeedback } from '@/context/FeedbackContext';
import { useMessageNotifications } from '@/context/MessageNotificationContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';
import type { Order } from '@/types/models';
import { formatBDT, formatShortDate, getEscrowBadgeMeta } from '@/utils/format';
import { getSafeImageUrl } from '@/utils/safeUrl';
import { getStoredToken } from '@/utils/tokenStorage';

export default function OrderDetailScreen() {
  const { palette } = useTheme();
  const { user, refreshUser } = useAuth();
  const { toast, confirm } = useFeedback();
  const { unreadByOrder, setFocusedOrder } = useMessageNotifications();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const orderId = typeof params.id === 'string' ? params.id : '';

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [chatVisible, setChatVisible] = useState(false);
  const [disputeVisible, setDisputeVisible] = useState(false);
  const [nowTs, setNowTs] = useState(() => Date.now());

  useEffect(() => {
    if (!orderId) return;
    setFocusedOrder(orderId);
    return () => setFocusedOrder(null);
  }, [orderId, setFocusedOrder]);

  useEffect(() => {
    if (order?.escrowStatus !== 'DELIVERED') return;
    const timer = setInterval(() => {
      setNowTs(Date.now());
    }, 10000);
    return () => clearInterval(timer);
  }, [order?.escrowStatus]);

  const loadOrder = useCallback(
    async (isRefresh = false) => {
      if (!orderId) return;
      if (isRefresh) setRefreshing(true);
      try {
        const { data } = await orderApi.getById(orderId);
        setOrder(data.data.order);
        setNowTs(Date.now());
        setErrorMsg('');
      } catch (err) {
        const apiErr = err as ApiAxiosError;
        setErrorMsg(apiErr.friendlyMessage || 'Order not found.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [orderId]
  );

  useEffect(() => {
    if (!orderId) return;
    let active = true;

    (async () => {
      try {
        const { data } = await orderApi.getById(orderId);
        if (!active) return;
        setOrder(data.data.order);
        setNowTs(Date.now());
        setErrorMsg('');
      } catch (err) {
        if (!active) return;
        const apiErr = err as ApiAxiosError;
        setErrorMsg(apiErr.friendlyMessage || 'Order not found.');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [orderId]);

  const handleDownloadReceipt = async () => {
    if (!order) return;
    if (Platform.OS === 'web') {
      toast.info('Receipt sharing is supported on Android and iOS builds.');
      return;
    }

    setDownloadingPdf(true);
    try {
      const token = await getStoredToken();
      const targetFile = new File(
        Paths.cache,
        `TrustTrade-Receipt-${order._id.slice(-8).toUpperCase()}.pdf`
      );
      const downloaded = await File.downloadFileAsync(
        `${API_BASE_URL}/orders/${order._id}/receipt`,
        targetFile,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          idempotent: true,
        }
      );

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(downloaded.uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Share TrustTrade BD Receipt',
        });
      } else {
        toast.success('Receipt saved to cache.');
      }
    } catch {
      toast.error('Failed to download PDF receipt.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!order) return;
    const ok = await confirm({
      title: 'Cancel order & refund',
      message: `${formatBDT(order.totalAmount)} will be refunded to your wallet immediately.`,
      confirmLabel: 'Cancel Order',
      danger: true,
    });
    if (!ok) return;

    setActionBusy(true);
    try {
      const { data } = await orderApi.cancel(order._id);
      setOrder(data.data.order);
      await refreshUser().catch(() => {});
      toast.success('Order cancelled and refunded to wallet.');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      toast.error(apiErr.friendlyMessage || 'Could not cancel order.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmDelivery = async () => {
    if (!order) return;
    const ok = await confirm({
      title: 'Confirm delivery received',
      message: `Confirm everything arrived accurately and release ${formatBDT(order.totalAmount)} from escrow to the seller?`,
      confirmLabel: 'Release Escrow',
    });
    if (!ok) return;

    setActionBusy(true);
    try {
      const { data } = await orderApi.confirmDelivery(order._id);
      setOrder(data.data.order);
      await refreshUser().catch(() => {});
      toast.success('Delivery confirmed and funds released.');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      toast.error(apiErr.friendlyMessage || 'Could not confirm delivery.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleShipOrder = async () => {
    if (!order) return;
    const ok = await confirm({
      title: 'Ship package via courier',
      message: 'Create a courier consignment ID and mark this escrow order as Shipped?',
      confirmLabel: 'Ship Package',
    });
    if (!ok) return;

    setActionBusy(true);
    try {
      const { data } = await orderApi.ship(order._id, { trackingNumber: '' });
      setOrder(data.data.order);
      toast.success('Order marked as shipped.');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      toast.error(apiErr.friendlyMessage || 'Could not ship order.');
    } finally {
      setActionBusy(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.centerScreen, { backgroundColor: palette.canvas }]}>
        <ActivityIndicator size="large" color={palette.brandLight} />
      </SafeAreaView>
    );
  }

  if (errorMsg || !order) {
    return (
      <SafeAreaView style={[styles.centerScreen, { backgroundColor: palette.canvas }]}>
        <Text style={[styles.errorText, { color: palette.inkPrimary }]}>
          {errorMsg || 'Order not found.'}
        </Text>
        <Button title="Back" variant="secondary" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const isSeller = user?.role === 'seller';
  const isBuyer = user?.role === 'buyer';
  const isTerminal = ['RELEASED', 'REFUNDED', 'RETURNED', 'EXPIRED'].includes(
    order.escrowStatus
  );
  const badge = getEscrowBadgeMeta(order.escrowStatus, palette);

  const inspectionExpired = order.escrowReleaseDate
    ? new Date(order.escrowReleaseDate).getTime() <= nowTs
    : false;
  const canRaiseDispute =
    isBuyer && order.escrowStatus === 'DELIVERED' && !inspectionExpired;
  const canConfirmDelivery =
    isBuyer && (order.escrowStatus === 'SHIPPED' || order.escrowStatus === 'DELIVERED');
  const canCancel = isBuyer && order.escrowStatus === 'LOCKED';
  const canShip = isSeller && order.escrowStatus === 'LOCKED';

  const sellerObj = typeof order.seller === 'object' ? order.seller : null;
  const buyerObj = typeof order.buyer === 'object' ? order.buyer : null;
  const counterpartyName = isBuyer
    ? sellerObj?.sellerProfile?.shopName || sellerObj?.name || 'Seller'
    : buyerObj?.name || 'Buyer';
  const counterpartyEmail = isBuyer ? '' : buyerObj?.email || '';

  return (
    <SafeAreaView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.screen, { backgroundColor: palette.canvas }]}
    >
      {/* Top Bar */}
      <View
        style={[
          styles.topBar,
          { backgroundColor: palette.surface, borderBottomColor: palette.borderHairline },
        ]}
      >
        <Pressable
          onPress={() => router.back()}
          style={[
            styles.iconBtn,
            { backgroundColor: palette.surfaceRaised, borderColor: palette.borderHairline },
          ]}
        >
          <ArrowLeft size={18} color={palette.inkPrimary} />
        </Pressable>

        <View style={styles.topMid}>
          <Text style={[styles.topTitle, { color: palette.inkPrimary }]}>
            #{order._id.slice(-8).toUpperCase()}
          </Text>
          <Text style={[styles.topSub, { color: palette.inkTertiary }]}>
            Placed {formatShortDate(order.createdAt)}
          </Text>
        </View>

        <Pressable
          onPress={() => void loadOrder(true)}
          style={[
            styles.iconBtn,
            { backgroundColor: palette.surfaceRaised, borderColor: palette.borderHairline },
          ]}
        >
          <RefreshCw size={17} color={palette.inkPrimary} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadOrder(true)}
            tintColor={palette.brandLight}
          />
        }
      >
        {/* Status & Quick Actions Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.statusHeader}>
            <Badge
              label={badge.label}
              textColor={badge.textColor}
              bgColor={badge.bgColor}
              borderColor={badge.borderColor}
            />
            <Button
              title={downloadingPdf ? 'Preparing...' : 'Receipt PDF'}
              size="sm"
              variant="secondary"
              loading={downloadingPdf}
              onPress={handleDownloadReceipt}
              leftIcon={<Download size={14} color={palette.inkPrimary} />}
            />
          </View>

          <EscrowTracker
            status={order.escrowStatus}
            escrowHistory={order.escrowHistory}
            escrowReleaseDate={order.escrowReleaseDate}
            createdAt={order.createdAt}
          />

          <CourierStatusTimeline
            courierStatus={order.courierStatus}
            courierStatusHistory={order.courierStatusHistory}
            trackingNumber={order.trackingNumber}
          />

          {!isTerminal && (canConfirmDelivery || canCancel || canRaiseDispute || canShip) && (
            <View style={[styles.actionGroup, { borderTopColor: palette.borderHairline }]}>
              {canConfirmDelivery && (
                <Button
                  title="Confirm Delivery & Release Escrow"
                  loading={actionBusy}
                  onPress={handleConfirmDelivery}
                  leftIcon={<CheckCircle2 size={16} color={palette.white} />}
                />
              )}

              {canShip && (
                <Button
                  title="Ship Package & Generate Consignment"
                  loading={actionBusy}
                  onPress={handleShipOrder}
                  leftIcon={<Truck size={16} color={palette.white} />}
                />
              )}

              {canRaiseDispute && (
                <Button
                  title="Raise a Problem (Unboxing Video)"
                  variant="danger"
                  disabled={actionBusy}
                  onPress={() => setDisputeVisible(true)}
                  leftIcon={<AlertTriangle size={16} color={palette.white} />}
                />
              )}

              {canCancel && (
                <Button
                  title="Cancel Order & Refund"
                  variant="danger"
                  loading={actionBusy}
                  onPress={handleCancelOrder}
                  leftIcon={<XCircle size={16} color={palette.white} />}
                />
              )}
            </View>
          )}
        </View>

        {/* Counterparty + Chat Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.borderHairline },
          ]}
        >
          <View style={styles.counterpartyRow}>
            <View style={styles.counterpartyInfo}>
              <Text style={[styles.sectionCaption, { color: palette.inkTertiary }]}>
                {isBuyer ? 'SELLER' : 'BUYER'}
              </Text>
              <Text style={[styles.counterpartyName, { color: palette.inkPrimary }]}>
                {counterpartyName}
              </Text>
              {counterpartyEmail ? (
                <Text style={[styles.counterpartyEmail, { color: palette.inkSecondary }]}>
                  {counterpartyEmail}
                </Text>
              ) : null}
            </View>

            <Button
              title={
                (unreadByOrder[order._id] || 0) > 0
                  ? `Order Chat (${unreadByOrder[order._id]})`
                  : 'Order Chat'
              }
              size="sm"
              variant={(unreadByOrder[order._id] || 0) > 0 ? 'primary' : 'secondary'}
              onPress={() => setChatVisible(true)}
              leftIcon={
                <MessageSquare
                  size={15}
                  color={
                    (unreadByOrder[order._id] || 0) > 0 ? palette.white : palette.inkPrimary
                  }
                />
              }
            />
          </View>
        </View>

        {/* Items Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.borderHairline },
          ]}
        >
          <Text style={[styles.cardTitle, { color: palette.inkPrimary }]}>
            Items ({order.items.length})
          </Text>

          {order.items.map((item, idx) => {
            const img = getSafeImageUrl(item.image);
            return (
              <View
                key={`${item.title}-${idx}`}
                style={[styles.lineItem, { borderBottomColor: palette.borderHairline }]}
              >
                <View style={[styles.itemThumb, { backgroundColor: palette.surfaceRaised }]}>
                  {img ? (
                    <Image source={{ uri: img }} style={styles.thumbImg} contentFit="cover" />
                  ) : (
                    <Package size={18} color={palette.inkTertiary} />
                  )}
                </View>

                <View style={styles.itemMid}>
                  <Text
                    numberOfLines={2}
                    style={[styles.itemTitle, { color: palette.inkPrimary }]}
                  >
                    {item.title}
                  </Text>
                  <Text style={[styles.itemMeta, { color: palette.inkTertiary }]}>
                    {formatBDT(item.price)} × {item.quantity}
                  </Text>
                </View>

                <Text style={[styles.itemTotal, { color: palette.inkPrimary }]}>
                  {formatBDT(item.price * item.quantity)}
                </Text>
              </View>
            );
          })}

          <View style={styles.financials}>
            {order.escrowStatus === 'RELEASED' && order.sellerReceives !== undefined ? (
              <>
                <View style={styles.finRow}>
                  <Text style={[styles.finLabel, { color: palette.inkTertiary }]}>
                    Platform fee
                  </Text>
                  <Text style={[styles.finVal, { color: palette.inkTertiary }]}>
                    −{formatBDT(order.platformFee)}
                  </Text>
                </View>
                <View style={styles.finRow}>
                  <Text style={[styles.finLabel, { color: palette.brandLight }]}>
                    Seller received
                  </Text>
                  <Text style={[styles.finVal, { color: palette.brandLight }]}>
                    {formatBDT(order.sellerReceives)}
                  </Text>
                </View>
              </>
            ) : null}

            <View style={styles.finRow}>
              <Text style={[styles.totalLabel, { color: palette.inkPrimary }]}>
                Total Paid ({order.paymentMethod === 'sslcommerz' ? 'SSLCommerz' : 'Wallet'})
              </Text>
              <Text style={[styles.totalVal, { color: palette.inkPrimary }]}>
                {formatBDT(order.totalAmount)}
              </Text>
            </View>
          </View>
        </View>

        {/* Shipping Address Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.borderHairline },
          ]}
        >
          <View style={styles.addrHeader}>
            <MapPin size={15} color={palette.seal} />
            <Text style={[styles.cardTitle, { color: palette.inkPrimary }]}>
              Delivery Address
            </Text>
          </View>
          <Text style={[styles.addrName, { color: palette.inkPrimary }]}>
            {order.shippingAddress?.fullName}
          </Text>
          <Text style={[styles.addrText, { color: palette.inkSecondary }]}>
            {order.shippingAddress?.address}
          </Text>
          <Text style={[styles.addrText, { color: palette.inkSecondary }]}>
            {order.shippingAddress?.city}
            {order.shippingAddress?.district ? `, ${order.shippingAddress.district}` : ''}
            {order.shippingAddress?.postalCode ? ` ${order.shippingAddress.postalCode}` : ''}
          </Text>
          <Text style={[styles.addrPhone, { color: palette.inkTertiary }]}>
            {order.shippingAddress?.phone}
          </Text>
        </View>

        {/* Eligible Buyer Review */}
        {isBuyer && (
          <WriteReview orderId={order._id} onSubmitted={() => void loadOrder()} />
        )}
      </ScrollView>

      <OrderChatModal
        visible={chatVisible}
        orderId={order._id}
        counterpartyName={counterpartyName}
        onClose={() => setChatVisible(false)}
      />

      <DisputeModal
        visible={disputeVisible}
        orderId={order._id}
        onSuccess={() => {
          setDisputeVisible(false);
          toast.success('Dispute submitted and escrow placed on hold.');
          void loadOrder();
        }}
        onCancel={() => setDisputeVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centerScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 14,
  },
  errorText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 16,
    textAlign: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topMid: {
    flex: 1,
  },
  topTitle: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 16,
  },
  topSub: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  card: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 16,
    gap: 12,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  actionGroup: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 8,
  },
  counterpartyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  counterpartyInfo: {
    flex: 1,
    gap: 2,
  },
  sectionCaption: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  counterpartyName: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 15.5,
  },
  counterpartyEmail: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
  },
  cardTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 15.5,
  },
  lineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  itemThumb: {
    width: 48,
    height: 48,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  itemMid: {
    flex: 1,
    gap: 2,
  },
  itemTitle: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13.5,
  },
  itemMeta: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
  },
  itemTotal: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 14,
  },
  financials: {
    gap: 5,
    paddingTop: 4,
  },
  finRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  finLabel: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
  },
  finVal: {
    fontFamily: FONTS.mono,
    fontSize: 12.5,
  },
  totalLabel: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14.5,
  },
  totalVal: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 17,
  },
  addrHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addrName: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14.5,
  },
  addrText: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    lineHeight: 19,
  },
  addrPhone: {
    fontFamily: FONTS.mono,
    fontSize: 12.5,
    marginTop: 2,
  },
});
