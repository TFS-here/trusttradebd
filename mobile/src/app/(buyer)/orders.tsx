import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { ChevronRight, Package, Truck } from 'lucide-react-native';
import { orderApi, type ApiAxiosError } from '@/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PlaceholderCard } from '@/components/ui/PlaceholderCard';
import { useAuth } from '@/context/AuthContext';
import { useMessageNotifications } from '@/context/MessageNotificationContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';
import type { Order } from '@/types/models';
import { formatBDT, formatShortDate, getEscrowBadgeMeta } from '@/utils/format';
import { getOptimizedImageUrl } from '@/utils/safeUrl';
import { readSwrCache, writeSwrCache } from '@/utils/cacheStorage';

interface CachedOrdersPayload {
  orders: Order[];
  totalPages: number;
}

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'LOCKED', label: 'Locked' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'ON_HOLD', label: 'Disputed' },
  { value: 'RELEASED', label: 'Completed' },
  { value: 'REFUNDED', label: 'Refunded' },
] as const;

export default function BuyerOrdersScreen() {
  const { palette } = useTheme();
  const { user } = useAuth();
  const { unreadByOrder } = useMessageNotifications();
  const router = useRouter();

  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadOrders = useCallback(
    async (targetPage: number, isRefresh = false) => {
      if (!user) return;
      if (isRefresh) setRefreshing(true);

      try {
        const { data } = await orderApi.getAll({
          page: targetPage,
          limit: 12,
          status: statusFilter || undefined,
        });
        setOrders(data.data.orders || []);
        setPage(targetPage);
        setTotalPages(data.data.pagination?.pages || 1);
        setErrorMsg('');
      } catch (err) {
        const apiErr = err as ApiAxiosError;
        setErrorMsg(apiErr.friendlyMessage || 'Could not load orders.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [statusFilter, user]
  );

  useEffect(() => {
    if (!user) return;
    let active = true;
    const isDefaultAll = statusFilter === '';
    const cacheKey = `tt_cache_orders_${user._id}`;

    (async () => {
      let hydratedFromCache = false;
      if (isDefaultAll) {
        const cached = await readSwrCache<CachedOrdersPayload>(cacheKey);
        if (active && cached && Array.isArray(cached.orders)) {
          hydratedFromCache = true;
          setOrders(cached.orders);
          setPage(1);
          setTotalPages(cached.totalPages || 1);
          setErrorMsg('');
          setLoading(false);
        }
      }

      try {
        const { data } = await orderApi.getAll({
          page: 1,
          limit: 12,
          status: statusFilter || undefined,
        });
        if (!active) return;
        const nextOrders = data.data.orders || [];
        const nextPages = data.data.pagination?.pages || 1;
        setOrders(nextOrders);
        setPage(1);
        setTotalPages(nextPages);
        setErrorMsg('');
        if (isDefaultAll) {
          void writeSwrCache<CachedOrdersPayload>(cacheKey, {
            orders: nextOrders,
            totalPages: nextPages,
          });
        }
      } catch (err) {
        if (!active) return;
        if (!hydratedFromCache) {
          const apiErr = err as ApiAxiosError;
          setErrorMsg(apiErr.friendlyMessage || 'Could not load orders.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [statusFilter, user]);

  if (!user) {
    return (
      <PlaceholderCard
        badge="SIGN IN REQUIRED"
        title="Escrow Orders & Disputes"
        description="Sign in to track your orders, inspect delivery timelines, download PDF receipts, message sellers, or open unboxing disputes."
        icon={<Package size={24} color={palette.brandLight} />}
        footer={<Button title="Sign In" onPress={() => router.push('/(auth)/login')} />}
      />
    );
  }

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: palette.canvas }]}
    >
      <FlatList
        data={loading ? [] : orders}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadOrders(1, true)}
            tintColor={palette.brandLight}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <Text style={[styles.title, { color: palette.inkPrimary }]}>Your Orders</Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabsRow}
            >
              {STATUS_TABS.map((tab) => {
                const selected = statusFilter === tab.value;
                return (
                  <Pressable
                    key={tab.value || 'all'}
                    onPress={() => {
                      setLoading(true);
                      setStatusFilter(tab.value);
                    }}
                    style={[
                      styles.tabChip,
                      {
                        backgroundColor: selected ? palette.brandSoft : palette.surface,
                        borderColor: selected ? palette.brand : palette.borderHairline,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        { color: selected ? palette.brandLight : palette.inkSecondary },
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        }
        renderItem={({ item }) => {
          const badge = getEscrowBadgeMeta(item.escrowStatus, palette);
          const unreadCount = unreadByOrder[item._id] || 0;
          const firstItem = item.items[0];
          const thumbUrl = getOptimizedImageUrl(firstItem?.image, 240);
          const sellerName =
            typeof item.seller === 'object'
              ? item.seller.sellerProfile?.shopName || item.seller.name
              : 'Verified Seller';

          return (
            <Pressable
              onPress={() =>
                router.push({ pathname: '/order/[id]', params: { id: item._id } })
              }
              style={({ pressed }) => [
                styles.orderCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              <View style={styles.cardTop}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={[styles.orderCode, { color: palette.inkPrimary }]}>
                    #{item._id.slice(-8).toUpperCase()}
                  </Text>
                  {unreadCount > 0 && (
                    <Badge
                      label={`${unreadCount} new`}
                      textColor={palette.white}
                      bgColor={palette.brand}
                      borderColor={palette.brand}
                      mono
                    />
                  )}
                </View>
                <Badge
                  label={badge.label}
                  textColor={badge.textColor}
                  bgColor={badge.bgColor}
                  borderColor={badge.borderColor}
                />
              </View>

              <View style={styles.itemRow}>
                <View style={[styles.thumbBox, { backgroundColor: palette.surfaceRaised }]}>
                  {thumbUrl ? (
                    <Image
                      source={{ uri: thumbUrl }}
                      style={styles.thumbImg}
                      contentFit="cover"
                    />
                  ) : (
                    <Package size={20} color={palette.inkTertiary} />
                  )}
                </View>

                <View style={styles.itemInfo}>
                  <Text
                    numberOfLines={1}
                    style={[styles.itemTitle, { color: palette.inkPrimary }]}
                  >
                    {firstItem?.title || 'Order item'}
                    {item.items.length > 1 ? ` +${item.items.length - 1} more` : ''}
                  </Text>
                  <Text style={[styles.sellerText, { color: palette.inkSecondary }]}>
                    {sellerName} • {formatShortDate(item.createdAt)}
                  </Text>
                  {item.courierStatus ? (
                    <View style={styles.courierRow}>
                      <Truck size={12} color={palette.statusShipped} />
                      <Text style={[styles.courierText, { color: palette.statusShipped }]}>
                        {item.courierStatus}
                        {item.trackingNumber ? ` (#${item.trackingNumber})` : ''}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <ChevronRight size={18} color={palette.inkTertiary} />
              </View>

              <View
                style={[styles.cardBottom, { borderTopColor: palette.borderHairline }]}
              >
                <Text style={[styles.methodLabel, { color: palette.inkTertiary }]}>
                  {item.paymentMethod === 'sslcommerz' ? 'SSLCommerz' : 'Escrow Wallet'}
                </Text>
                <Text style={[styles.totalText, { color: palette.inkPrimary }]}>
                  {formatBDT(item.totalAmount)}
                </Text>
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={palette.brandLight} />
            </View>
          ) : errorMsg ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: palette.surface, borderColor: palette.borderHairline },
              ]}
            >
              <Text style={[styles.emptyTitle, { color: palette.inkPrimary }]}>
                Could not load orders
              </Text>
              <Text style={[styles.emptySub, { color: palette.inkSecondary }]}>
                {errorMsg}
              </Text>
              <Button
                title="Retry"
                size="sm"
                onPress={() => {
                  setLoading(true);
                  void loadOrders(1);
                }}
              />
            </View>
          ) : (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: palette.surface, borderColor: palette.borderHairline },
              ]}
            >
              <Text style={[styles.emptyTitle, { color: palette.inkPrimary }]}>
                No orders yet
              </Text>
              <Text style={[styles.emptySub, { color: palette.inkSecondary }]}>
                Orders you place with escrow protection appear here.
              </Text>
              <Button
                title="Browse Marketplace"
                size="sm"
                onPress={() => router.replace('/(buyer)')}
              />
            </View>
          )
        }
        ListFooterComponent={
          totalPages > 1 ? (
            <View style={styles.pagerRow}>
              <Button
                title="Prev"
                size="sm"
                variant="ghost"
                disabled={page <= 1}
                onPress={() => {
                  setLoading(true);
                  void loadOrders(Math.max(1, page - 1));
                }}
              />
              <Text style={[styles.pagerText, { color: palette.inkSecondary }]}>
                Page {page} of {totalPages}
              </Text>
              <Button
                title="Next"
                size="sm"
                variant="ghost"
                disabled={page >= totalPages}
                onPress={() => {
                  setLoading(true);
                  void loadOrders(Math.min(totalPages, page + 1));
                }}
              />
            </View>
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 12,
  },
  headerBlock: {
    gap: 12,
    marginBottom: 4,
  },
  title: {
    fontFamily: FONTS.sansBold,
    fontSize: 22,
  },
  tabsRow: {
    gap: 8,
  },
  tabChip: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  tabText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12.5,
  },
  orderCard: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 14,
    gap: 12,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  orderCode: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 14,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumbBox: {
    width: 52,
    height: 52,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  itemInfo: {
    flex: 1,
    gap: 3,
  },
  itemTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
  sellerText: {
    fontFamily: FONTS.sans,
    fontSize: 12,
  },
  courierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  courierText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 10,
  },
  methodLabel: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
  },
  totalText: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 16,
  },
  centerBox: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 16,
  },
  emptySub: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    textAlign: 'center',
    marginBottom: 4,
  },
  pagerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },
  pagerText: {
    fontFamily: FONTS.mono,
    fontSize: 12,
  },
});
