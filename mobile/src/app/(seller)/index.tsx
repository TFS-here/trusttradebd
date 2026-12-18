import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, Moon, Plus, Sun } from 'lucide-react-native';
import { orderApi, walletApi, type ApiAxiosError } from '@/api';
import { LogoIcon } from '@/components/brand/LogoIcon';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';
import type { Order } from '@/types/models';
import { formatBDT, formatShortDate, getEscrowBadgeMeta } from '@/utils/format';
import { readSwrCache, writeSwrCache } from '@/utils/cacheStorage';

interface CachedSellerDashboard {
  stats: SellerAnalyticsStats;
  recentOrders: Order[];
  availableBalance: number;
  escrowBalance: number;
}

interface SellerAnalyticsStats {
  totalOrders: number;
  completedOrders: number;
  pendingOrders: number;
  totalRevenue: number;
}

export default function SellerDashboardScreen() {
  const { palette, isDark, toggleTheme } = useTheme();
  const { user } = useAuth();
  const router = useRouter();

  const [stats, setStats] = useState<SellerAnalyticsStats>({
    totalOrders: 0,
    completedOrders: 0,
    pendingOrders: 0,
    totalRevenue: 0,
  });
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [walletAvailable, setWalletAvailable] = useState(
    user?.wallet?.availableBalance ?? 0
  );
  const [walletEscrow, setWalletEscrow] = useState(user?.wallet?.escrowBalance ?? 0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [analyticsRes, balRes] = await Promise.all([
        orderApi.getSellerAnalytics(),
        walletApi.getBalance(),
      ]);

      const raw = analyticsRes.data.data as {
        analytics?: SellerAnalyticsStats;
        recentOrders?: Order[];
      };

      if (raw.analytics) setStats(raw.analytics);
      setRecentOrders(raw.recentOrders || []);
      setWalletAvailable(balRes.data.data.wallet.availableBalance ?? 0);
      setWalletEscrow(balRes.data.data.wallet.escrowBalance ?? 0);
      setErrorMsg('');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      setErrorMsg(apiErr.friendlyMessage || 'Could not load seller dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const cacheKey = user?._id ? `tt_cache_seller_dash_${user._id}` : null;

    (async () => {
      let hydratedFromCache = false;
      if (cacheKey) {
        const cached = await readSwrCache<CachedSellerDashboard>(cacheKey);
        if (active && cached) {
          hydratedFromCache = true;
          if (cached.stats) setStats(cached.stats);
          setRecentOrders(cached.recentOrders || []);
          setWalletAvailable(cached.availableBalance ?? 0);
          setWalletEscrow(cached.escrowBalance ?? 0);
          setErrorMsg('');
          setLoading(false);
        }
      }

      try {
        const [analyticsRes, balRes] = await Promise.all([
          orderApi.getSellerAnalytics(),
          walletApi.getBalance(),
        ]);

        if (!active) return;
        const raw = analyticsRes.data.data as {
          analytics?: SellerAnalyticsStats;
          recentOrders?: Order[];
        };

        const nextStats = raw.analytics || {
          totalOrders: 0,
          completedOrders: 0,
          pendingOrders: 0,
          totalRevenue: 0,
        };
        const nextOrders = raw.recentOrders || [];
        const nextAvailable = balRes.data.data.wallet.availableBalance ?? 0;
        const nextEscrow = balRes.data.data.wallet.escrowBalance ?? 0;

        if (raw.analytics) setStats(raw.analytics);
        setRecentOrders(nextOrders);
        setWalletAvailable(nextAvailable);
        setWalletEscrow(nextEscrow);
        setErrorMsg('');

        if (cacheKey) {
          void writeSwrCache<CachedSellerDashboard>(cacheKey, {
            stats: nextStats,
            recentOrders: nextOrders,
            availableBalance: nextAvailable,
            escrowBalance: nextEscrow,
          });
        }
      } catch (err) {
        if (!active) return;
        if (!hydratedFromCache) {
          const apiErr = err as ApiAxiosError;
          setErrorMsg(apiErr.friendlyMessage || 'Could not load seller dashboard.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [user?._id]);

  const otherOrders = Math.max(
    0,
    stats.totalOrders - stats.completedOrders - stats.pendingOrders
  );
  const completedPct = stats.totalOrders
    ? (stats.completedOrders / stats.totalOrders) * 100
    : 0;
  const pendingPct = stats.totalOrders
    ? (stats.pendingOrders / stats.totalOrders) * 100
    : 0;
  const otherPct = stats.totalOrders
    ? Math.max(0, 100 - completedPct - pendingPct)
    : 0;

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: palette.canvas }]}
    >
      {/* Header */}
      <View
        style={[
          styles.navbar,
          { backgroundColor: palette.surface, borderBottomColor: palette.borderHairline },
        ]}
      >
        <View style={styles.brandLeft}>
          <LogoIcon size="sm" />
          <View>
            <Text numberOfLines={1} style={[styles.shopTitle, { color: palette.inkPrimary }]}>
              {user?.sellerProfile?.shopName || user?.name || 'Seller Shop'}
            </Text>
            <Text style={[styles.shopSub, { color: palette.seal }]}>SELLER WORKSPACE</Text>
          </View>
        </View>

        <View style={styles.navActions}>
          <Pressable
            onPress={toggleTheme}
            style={[
              styles.iconBtn,
              { backgroundColor: palette.surfaceRaised, borderColor: palette.borderHairline },
            ]}
          >
            {isDark ? (
              <Sun size={17} color={palette.seal} />
            ) : (
              <Moon size={17} color={palette.inkSecondary} />
            )}
          </Pressable>
          <Button
            title="New Item"
            size="sm"
            onPress={() => router.push('/(seller)/products')}
            leftIcon={<Plus size={14} color={palette.white} />}
          />
        </View>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={palette.brandLight} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void fetchDashboard(true)}
              tintColor={palette.brandLight}
            />
          }
        >
          {errorMsg ? (
            <View
              style={[
                styles.errorCard,
                { backgroundColor: palette.statusHoldSoft, borderColor: palette.statusHold },
              ]}
            >
              <Text style={[styles.errorText, { color: palette.statusHoldText }]}>
                {errorMsg}
              </Text>
            </View>
          ) : null}

          {/* Wallet Strip */}
          <View
            style={[
              styles.walletCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View>
              <Text style={[styles.caption, { color: palette.inkTertiary }]}>
                AVAILABLE PAYOUT
              </Text>
              <Text style={[styles.walletVal, { color: palette.brandLight }]}>
                {formatBDT(walletAvailable)}
              </Text>
            </View>
            <View style={styles.rightCol}>
              <Text style={[styles.caption, { color: palette.inkTertiary }]}>
                IN BUYER ESCROW
              </Text>
              <Text style={[styles.walletVal, { color: palette.seal }]}>
                {formatBDT(walletEscrow)}
              </Text>
            </View>
          </View>

          {/* 2x2 Analytics Grid */}
          <View style={styles.statsGrid}>
            <View
              style={[
                styles.statCard,
                { backgroundColor: palette.surface, borderColor: palette.borderHairline },
              ]}
            >
              <Text style={[styles.statLabel, { color: palette.inkSecondary }]}>
                Net Revenue
              </Text>
              <Text style={[styles.statVal, { color: palette.inkPrimary }]}>
                {formatBDT(stats.totalRevenue)}
              </Text>
            </View>
            <View
              style={[
                styles.statCard,
                { backgroundColor: palette.surface, borderColor: palette.borderHairline },
              ]}
            >
              <Text style={[styles.statLabel, { color: palette.inkSecondary }]}>
                Total Orders
              </Text>
              <Text style={[styles.statVal, { color: palette.inkPrimary }]}>
                {stats.totalOrders}
              </Text>
            </View>
            <View
              style={[
                styles.statCard,
                { backgroundColor: palette.surface, borderColor: palette.borderHairline },
              ]}
            >
              <Text style={[styles.statLabel, { color: palette.inkSecondary }]}>
                Completed
              </Text>
              <Text style={[styles.statVal, { color: palette.brandLight }]}>
                {stats.completedOrders}
              </Text>
            </View>
            <View
              style={[
                styles.statCard,
                { backgroundColor: palette.surface, borderColor: palette.borderHairline },
              ]}
            >
              <Text style={[styles.statLabel, { color: palette.inkSecondary }]}>
                In Progress
              </Text>
              <Text style={[styles.statVal, { color: palette.seal }]}>
                {stats.pendingOrders}
              </Text>
            </View>
          </View>

          {/* Status Breakdown Bar */}
          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface, borderColor: palette.borderHairline },
            ]}
          >
            <Text style={[styles.cardTitle, { color: palette.inkPrimary }]}>
              Order Status Breakdown
            </Text>
            {stats.totalOrders > 0 ? (
              <>
                <View style={[styles.barTrack, { backgroundColor: palette.borderHairline }]}>
                  {completedPct > 0 && (
                    <View
                      style={{
                        width: `${completedPct}%`,
                        backgroundColor: palette.brand,
                      }}
                    />
                  )}
                  {pendingPct > 0 && (
                    <View
                      style={{ width: `${pendingPct}%`, backgroundColor: palette.seal }}
                    />
                  )}
                  {otherPct > 0 && (
                    <View
                      style={{
                        width: `${otherPct}%`,
                        backgroundColor: palette.statusHold,
                      }}
                    />
                  )}
                </View>
                <View style={styles.legendRow}>
                  <Text style={[styles.legendText, { color: palette.brandLight }]}>
                    ● Released ({stats.completedOrders})
                  </Text>
                  <Text style={[styles.legendText, { color: palette.seal }]}>
                    ● Active ({stats.pendingOrders})
                  </Text>
                  <Text style={[styles.legendText, { color: palette.statusHoldText }]}>
                    ● Other ({otherOrders})
                  </Text>
                </View>
              </>
            ) : (
              <Text style={[styles.emptySub, { color: palette.inkSecondary }]}>
                No orders received yet.
              </Text>
            )}
          </View>

          {/* Recent Orders */}
          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface, borderColor: palette.borderHairline },
            ]}
          >
            <View style={styles.recentHeader}>
              <Text style={[styles.cardTitle, { color: palette.inkPrimary }]}>
                Recent Orders
              </Text>
              <Pressable onPress={() => router.push('/(seller)/orders')}>
                <Text style={[styles.seeAll, { color: palette.brandLight }]}>View all</Text>
              </Pressable>
            </View>

            {recentOrders.length === 0 ? (
              <Text style={[styles.emptySub, { color: palette.inkSecondary }]}>
                Incoming orders will appear here once buyers check out.
              </Text>
            ) : (
              recentOrders.map((order) => {
                const badge = getEscrowBadgeMeta(order.escrowStatus, palette);
                const buyerName =
                  typeof order.buyer === 'object' ? order.buyer?.name : 'Buyer';

                return (
                  <Pressable
                    key={order._id}
                    onPress={() =>
                      router.push({ pathname: '/order/[id]', params: { id: order._id } })
                    }
                    style={[styles.orderRow, { borderTopColor: palette.borderHairline }]}
                  >
                    <View style={styles.orderMid}>
                      <View style={styles.orderTop}>
                        <Text style={[styles.orderCode, { color: palette.inkPrimary }]}>
                          #{order._id.slice(-8).toUpperCase()}
                        </Text>
                        <Badge
                          label={badge.label}
                          textColor={badge.textColor}
                          bgColor={badge.bgColor}
                          borderColor={badge.borderColor}
                        />
                      </View>
                      <Text style={[styles.orderMeta, { color: palette.inkSecondary }]}>
                        {buyerName} • {formatShortDate(order.createdAt)}
                      </Text>
                    </View>
                    <Text style={[styles.orderAmt, { color: palette.inkPrimary }]}>
                      {formatBDT(order.totalAmount)}
                    </Text>
                    <ChevronRight size={16} color={palette.inkTertiary} />
                  </Pressable>
                );
              })
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  navbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  shopTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 16,
  },
  shopSub: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 14,
  },
  errorCard: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
  },
  errorText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  walletCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 16,
  },
  rightCol: {
    alignItems: 'flex-end',
  },
  caption: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10,
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  walletVal: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 19,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    width: '48.5%',
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 14,
    gap: 4,
  },
  statLabel: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
  },
  statVal: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 20,
  },
  card: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 16,
    gap: 10,
  },
  cardTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 15.5,
  },
  barTrack: {
    height: 10,
    borderRadius: RADII.sm,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  legendText: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  seeAll: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  emptySub: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
  },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 12,
    marginTop: 2,
  },
  orderMid: {
    flex: 1,
    gap: 4,
  },
  orderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  orderCode: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 13,
  },
  orderMeta: {
    fontFamily: FONTS.sans,
    fontSize: 12,
  },
  orderAmt: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 14,
  },
});
