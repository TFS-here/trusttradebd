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
import { ChevronRight, Package, Truck } from 'lucide-react-native';
import { orderApi, type ApiAxiosError } from '@/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useMessageNotifications } from '@/context/MessageNotificationContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';
import type { Order } from '@/types/models';
import { formatBDT, formatShortDate, getEscrowBadgeMeta } from '@/utils/format';

const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'LOCKED', label: 'Action Needed' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'RELEASED', label: 'Released' },
  { value: 'ON_HOLD', label: 'Disputed' },
  { value: 'REFUNDED', label: 'Refunded' },
] as const;

export default function SellerOrdersScreen() {
  const { palette } = useTheme();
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
      if (isRefresh) setRefreshing(true);
      try {
        const { data } = await orderApi.getAll({
          page: targetPage,
          limit: 15,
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
    [statusFilter]
  );

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const { data } = await orderApi.getAll({
          page: 1,
          limit: 15,
          status: statusFilter || undefined,
        });
        if (!active) return;
        setOrders(data.data.orders || []);
        setPage(1);
        setTotalPages(data.data.pagination?.pages || 1);
        setErrorMsg('');
      } catch (err) {
        if (!active) return;
        const apiErr = err as ApiAxiosError;
        setErrorMsg(apiErr.friendlyMessage || 'Could not load orders.');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [statusFilter]);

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
            onRefresh={() => void loadOrders(1, true)}
            tintColor={palette.brandLight}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <Text style={[styles.title, { color: palette.inkPrimary }]}>
              Incoming Orders
            </Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabsRow}
            >
              {STATUS_FILTERS.map((tab) => {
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
                        backgroundColor: selected ? palette.sealSoft : palette.surface,
                        borderColor: selected ? palette.seal : palette.borderHairline,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        { color: selected ? palette.seal : palette.inkSecondary },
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
          const buyerName =
            typeof item.buyer === 'object' ? item.buyer?.name : 'Buyer';
          const firstTitle = item.items[0]?.title || 'Order item';

          return (
            <Pressable
              onPress={() =>
                router.push({ pathname: '/order/[id]', params: { id: item._id } })
              }
              style={({ pressed }) => [
                styles.orderCard,
                {
                  backgroundColor: palette.surface,
                  borderColor:
                    item.escrowStatus === 'LOCKED' ? palette.seal : palette.border,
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

              <View style={styles.cardBody}>
                <View style={styles.cardLeft}>
                  <Text
                    numberOfLines={1}
                    style={[styles.itemTitle, { color: palette.inkPrimary }]}
                  >
                    {firstTitle}
                    {item.items.length > 1 ? ` +${item.items.length - 1} more` : ''}
                  </Text>
                  <Text style={[styles.metaText, { color: palette.inkSecondary }]}>
                    Buyer: {buyerName} • {formatShortDate(item.createdAt)}
                  </Text>
                  {item.escrowStatus === 'LOCKED' ? (
                    <View style={styles.shipPrompt}>
                      <Truck size={13} color={palette.seal} />
                      <Text style={[styles.shipPromptText, { color: palette.seal }]}>
                        Ready to ship — tap to fulfill
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.rightCol}>
                  <Text style={[styles.totalText, { color: palette.inkPrimary }]}>
                    {formatBDT(item.totalAmount)}
                  </Text>
                  <ChevronRight size={16} color={palette.inkTertiary} />
                </View>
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
                Could not load incoming orders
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
              <Package size={24} color={palette.inkTertiary} />
              <Text style={[styles.emptyTitle, { color: palette.inkPrimary }]}>
                No orders in this status
              </Text>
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
    gap: 10,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderCode: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 14,
  },
  cardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cardLeft: {
    flex: 1,
    gap: 3,
  },
  itemTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
  metaText: {
    fontFamily: FONTS.sans,
    fontSize: 12,
  },
  shipPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  shipPromptText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  rightCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  totalText: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 15,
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
    gap: 8,
  },
  emptyTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 15.5,
  },
  emptySub: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    textAlign: 'center',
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
