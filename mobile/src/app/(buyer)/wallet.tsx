import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowDownLeft, ArrowUpRight, Lock, Wallet as WalletIcon, X } from 'lucide-react-native';
import { walletApi, type ApiAxiosError } from '@/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PlaceholderCard } from '@/components/ui/PlaceholderCard';
import { useAuth } from '@/context/AuthContext';
import { useFeedback } from '@/context/FeedbackContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';
import type { WalletTransaction } from '@/types/models';
import { formatBDT, formatDateTime } from '@/utils/format';

type ModalMode = 'deposit' | 'withdraw' | null;

const FILTER_TABS = [
  { value: '', label: 'All' },
  { value: 'DEPOSIT', label: 'Deposits' },
  { value: 'WITHDRAWAL', label: 'Withdrawals' },
  { value: 'ORDER_LOCK', label: 'Escrow' },
  { value: 'ORDER_RELEASE', label: 'Releases' },
  { value: 'REFUND', label: 'Refunds' },
] as const;

export default function BuyerWalletScreen() {
  const { palette } = useTheme();
  const { user, refreshUser } = useAuth();
  const { toast } = useFeedback();
  const router = useRouter();

  const [balance, setBalance] = useState(user?.wallet?.availableBalance ?? 0);
  const [escrowBalance, setEscrowBalance] = useState(user?.wallet?.escrowBalance ?? 0);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [filterType, setFilterType] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [amountInput, setAmountInput] = useState('');
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadWalletData = useCallback(
    async (targetPage: number, mode: 'refresh' | 'silent') => {
      if (!user) return;
      if (mode === 'refresh') setRefreshing(true);

      try {
        const [balRes, txRes] = await Promise.all([
          walletApi.getBalance(),
          walletApi.getTransactions({
            page: targetPage,
            limit: 15,
            type: filterType || undefined,
          }),
        ]);

        const w = balRes.data.data.wallet;
        setBalance(w.availableBalance ?? w.balance ?? 0);
        setEscrowBalance(w.escrowBalance ?? 0);
        setTransactions(txRes.data.data.transactions || []);
        setPage(targetPage);
        setTotalPages(txRes.data.data.pagination?.pages || 1);
      } catch {
        // Keep current balance on transient refresh errors.
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filterType, user]
  );

  useEffect(() => {
    if (!user) return;
    let active = true;

    (async () => {
      try {
        const [balRes, txRes] = await Promise.all([
          walletApi.getBalance(),
          walletApi.getTransactions({
            page: 1,
            limit: 15,
            type: filterType || undefined,
          }),
        ]);

        if (!active) return;
        const w = balRes.data.data.wallet;
        setBalance(w.availableBalance ?? w.balance ?? 0);
        setEscrowBalance(w.escrowBalance ?? 0);
        setTransactions(txRes.data.data.transactions || []);
        setPage(1);
        setTotalPages(txRes.data.data.pagination?.pages || 1);
      } catch {
        // Fail quietly if offline.
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [filterType, user]);

  if (!user) {
    return (
      <PlaceholderCard
        badge="SIGN IN REQUIRED"
        title="Escrow Wallet & Ledger"
        description="Sign in to view your available balance, track escrow-locked funds, deposit via SSLCommerz, or request withdrawals."
        icon={<WalletIcon size={24} color={palette.seal} />}
        footer={<Button title="Sign In" onPress={() => router.push('/(auth)/login')} />}
      />
    );
  }

  const handleOpenModal = (mode: ModalMode) => {
    setModalMode(mode);
    setAmountInput('');
    setModalError('');
  };

  const handleModalSubmit = async () => {
    const num = parseFloat(amountInput);

    if (modalMode === 'deposit') {
      if (!amountInput || Number.isNaN(num) || num < 10) {
        setModalError('Minimum deposit amount is ৳10.');
        return;
      }
      if (num > 100000) {
        setModalError('Maximum single deposit is ৳1,00,000.');
        return;
      }

      setModalError('');
      setSubmitting(true);
      try {
        const rounded = parseFloat(num.toFixed(2));
        const { data } = await walletApi.deposit(rounded);
        const gatewayUrl = data.data?.GatewayPageURL || data.GatewayPageURL;

        setModalMode(null);
        if (gatewayUrl) {
          router.push({
            pathname: '/sslcommerz-webview',
            params: { gatewayUrl, mode: 'wallet' },
          });
        } else {
          await refreshUser().catch(() => {});
          await loadWalletData(1, 'silent');
          toast.success(`Deposited ${formatBDT(rounded)}`);
        }
      } catch (err) {
        const apiErr = err as ApiAxiosError;
        setModalError(apiErr.friendlyMessage || 'Could not initiate deposit.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (modalMode === 'withdraw') {
      if (!amountInput || Number.isNaN(num) || num <= 0) {
        setModalError('Enter a valid withdrawal amount.');
        return;
      }
      if (num > balance) {
        setModalError(`Cannot exceed available balance of ${formatBDT(balance)}.`);
        return;
      }

      setModalError('');
      setSubmitting(true);
      try {
        const rounded = parseFloat(num.toFixed(2));
        await walletApi.withdraw(rounded);
        setModalMode(null);
        await refreshUser().catch(() => {});
        await loadWalletData(1, 'silent');
        toast.success(`${formatBDT(rounded)} withdrawn from wallet.`);
      } catch (err) {
        const apiErr = err as ApiAxiosError;
        setModalError(apiErr.friendlyMessage || 'Withdrawal failed.');
      } finally {
        setSubmitting(false);
      }
    }
  };

  const getTxStyle = (tx: WalletTransaction) => {
    switch (tx.type) {
      case 'DEPOSIT':
      case 'ORDER_RELEASE':
        return {
          label: tx.type === 'DEPOSIT' ? 'Deposit' : 'Released',
          sign: '+',
          color: palette.brandLight,
          bg: palette.brandSoft,
          border: palette.brand,
        };
      case 'REFUND':
        return {
          label: 'Refund',
          sign: '+',
          color: palette.statusShipped,
          bg: palette.statusShippedSoft,
          border: palette.statusShipped,
        };
      case 'ORDER_LOCK':
        return {
          label: 'Escrow Lock',
          sign: '−',
          color: palette.seal,
          bg: palette.sealSoft,
          border: palette.seal,
        };
      case 'WITHDRAWAL':
        return {
          label: 'Withdrawal',
          sign: '−',
          color: palette.statusHoldText,
          bg: palette.statusHoldSoft,
          border: palette.statusHold,
        };
      case 'FEE':
      default:
        return {
          label: 'Platform Fee',
          sign: '−',
          color: palette.statusNeutral,
          bg: palette.statusNeutralSoft,
          border: palette.statusNeutral,
        };
    }
  };

  const quickPresets =
    modalMode === 'deposit'
      ? [
          { label: '৳500', value: 500 },
          { label: '৳1,000', value: 1000 },
          { label: '৳2,000', value: 2000 },
          { label: '৳5,000', value: 5000 },
        ]
      : [
          { label: '25%', value: Math.floor(balance * 0.25) },
          { label: '50%', value: Math.floor(balance * 0.5) },
          { label: 'All', value: Math.floor(balance) },
        ].filter((p) => p.value > 0);

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: palette.canvas }]}
    >
      <FlatList
        data={loading ? [] : transactions}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadWalletData(1, 'refresh')}
            tintColor={palette.brandLight}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerStack}>
            <Text style={[styles.screenTitle, { color: palette.inkPrimary }]}>
              Escrow Wallet
            </Text>

            {/* Balance Card */}
            <View
              style={[
                styles.balanceCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <View style={styles.balanceRow}>
                <View>
                  <Text style={[styles.caption, { color: palette.inkTertiary }]}>
                    AVAILABLE BALANCE
                  </Text>
                  <Text style={[styles.mainBalance, { color: palette.inkPrimary }]}>
                    {formatBDT(balance)}
                  </Text>
                </View>

                <View style={styles.escrowCol}>
                  <View style={styles.lockTag}>
                    <Lock size={12} color={palette.seal} />
                    <Text style={[styles.caption, { color: palette.seal }]}>IN ESCROW</Text>
                  </View>
                  <Text style={[styles.escrowBalance, { color: palette.seal }]}>
                    {formatBDT(escrowBalance)}
                  </Text>
                </View>
              </View>

              <View style={styles.walletBtnRow}>
                <Button
                  title="Deposit"
                  leftIcon={<ArrowDownLeft size={16} color={palette.white} />}
                  onPress={() => handleOpenModal('deposit')}
                  style={styles.flexBtn}
                />
                <Button
                  title="Withdraw"
                  variant="secondary"
                  leftIcon={<ArrowUpRight size={16} color={palette.inkPrimary} />}
                  onPress={() => handleOpenModal('withdraw')}
                  disabled={balance <= 0}
                  style={styles.flexBtn}
                />
              </View>
            </View>

            {/* Filter Tabs */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterBar}
            >
              {FILTER_TABS.map((tab) => {
                const selected = filterType === tab.value;
                return (
                  <Pressable
                    key={tab.value || 'all'}
                    onPress={() => {
                      setLoading(true);
                      setFilterType(tab.value);
                    }}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: selected ? palette.brandSoft : palette.surface,
                        borderColor: selected ? palette.brand : palette.borderHairline,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: selected ? palette.brandLight : palette.inkSecondary },
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={[styles.ledgerHeading, { color: palette.inkSecondary }]}>
              Transaction Ledger
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const meta = getTxStyle(item);
          return (
            <View
              style={[
                styles.txRow,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.borderHairline,
                },
              ]}
            >
              <View style={styles.txLeft}>
                <Badge
                  label={meta.label}
                  textColor={meta.color}
                  bgColor={meta.bg}
                  borderColor={meta.border}
                  mono
                />
                <Text
                  numberOfLines={2}
                  style={[styles.txDesc, { color: palette.inkPrimary }]}
                >
                  {item.description}
                </Text>
                <Text style={[styles.txDate, { color: palette.inkTertiary }]}>
                  {formatDateTime(item.createdAt)}
                </Text>
              </View>

              <View style={styles.txRight}>
                <Text style={[styles.txAmount, { color: meta.color }]}>
                  {meta.sign}
                  {formatBDT(item.amount)}
                </Text>
                <Text style={[styles.txAfter, { color: palette.inkTertiary }]}>
                  Bal {formatBDT(item.balanceAfter)}
                </Text>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={palette.brandLight} />
            </View>
          ) : (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: palette.surface, borderColor: palette.borderHairline },
              ]}
            >
              <Text style={[styles.emptyText, { color: palette.inkSecondary }]}>
                No ledger entries found for this filter.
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
                onPress={() => loadWalletData(Math.max(1, page - 1), 'refresh')}
              />
              <Text style={[styles.pageLabel, { color: palette.inkSecondary }]}>
                Page {page} of {totalPages}
              </Text>
              <Button
                title="Next"
                size="sm"
                variant="ghost"
                disabled={page >= totalPages}
                onPress={() => loadWalletData(Math.min(totalPages, page + 1), 'refresh')}
              />
            </View>
          ) : undefined
        }
      />

      {/* Deposit / Withdraw Modal */}
      <Modal
        visible={modalMode !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!submitting) setModalMode(null);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: palette.inkPrimary }]}>
                {modalMode === 'deposit' ? 'Deposit Funds' : 'Withdraw Funds'}
              </Text>
              <Pressable
                onPress={() => {
                  if (!submitting) setModalMode(null);
                }}
                hitSlop={8}
              >
                <X size={18} color={palette.inkTertiary} />
              </Pressable>
            </View>

            <Text style={[styles.modalSub, { color: palette.inkSecondary }]}>
              {modalMode === 'deposit'
                ? 'Top up via SSLCommerz (bKash, Nagad, Cards). Min ৳10, max ৳1,00,000.'
                : `Transfer from available balance (${formatBDT(balance)}).`}
            </Text>

            {quickPresets.length > 0 && (
              <View style={styles.presetRow}>
                {quickPresets.map((preset) => (
                  <Pressable
                    key={preset.label}
                    onPress={() => {
                      setAmountInput(String(preset.value));
                      setModalError('');
                    }}
                    style={[
                      styles.presetPill,
                      {
                        backgroundColor:
                          amountInput === String(preset.value)
                            ? palette.brandSoft
                            : palette.surfaceRaised,
                        borderColor:
                          amountInput === String(preset.value)
                            ? palette.brand
                            : palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        {
                          color:
                            amountInput === String(preset.value)
                              ? palette.brandLight
                              : palette.inkPrimary,
                        },
                      ]}
                    >
                      {preset.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            <View
              style={[
                styles.amountBox,
                {
                  backgroundColor: palette.surfaceSunken,
                  borderColor: modalError ? palette.statusHoldText : palette.border,
                },
              ]}
            >
              <Text style={[styles.currencySign, { color: palette.inkTertiary }]}>৳</Text>
              <TextInput
                value={amountInput}
                onChangeText={(txt) => {
                  setAmountInput(txt);
                  if (modalError) setModalError('');
                }}
                placeholder={modalMode === 'deposit' ? '1000' : String(Math.floor(balance))}
                placeholderTextColor={palette.inkTertiary}
                keyboardType="decimal-pad"
                style={[styles.amountInput, { color: palette.inkPrimary }]}
              />
            </View>

            {modalError ? (
              <Text style={[styles.modalErr, { color: palette.statusHoldText }]}>
                {modalError}
              </Text>
            ) : null}

            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="secondary"
                disabled={submitting}
                onPress={() => setModalMode(null)}
                style={styles.flexBtn}
              />
              <Button
                title={modalMode === 'deposit' ? 'Pay with SSLCommerz' : 'Withdraw Now'}
                loading={submitting}
                onPress={handleModalSubmit}
                style={styles.flexBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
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
    gap: 10,
  },
  headerStack: {
    gap: 14,
    marginBottom: 4,
  },
  screenTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 22,
  },
  balanceCard: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 16,
    gap: 14,
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  caption: {
    fontFamily: FONTS.monoMedium,
    fontSize: 10.5,
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  mainBalance: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 26,
  },
  escrowCol: {
    alignItems: 'flex-end',
  },
  lockTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  escrowBalance: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 17,
  },
  walletBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  flexBtn: {
    flex: 1,
  },
  filterBar: {
    gap: 8,
  },
  filterChip: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterChipText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12.5,
  },
  ledgerHeading: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
  txRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
  },
  txLeft: {
    flex: 1,
    gap: 5,
  },
  txDesc: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13.5,
    lineHeight: 18,
  },
  txDate: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  txRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
  },
  txAmount: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 15,
  },
  txAfter: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  centerBox: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
  },
  pagerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 6,
  },
  pageLabel: {
    fontFamily: FONTS.mono,
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 20,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 18,
  },
  modalSub: {
    fontFamily: FONTS.sans,
    fontSize: 13,
    lineHeight: 19,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetPill: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  presetText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 12.5,
  },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    height: 48,
    gap: 8,
  },
  currencySign: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 18,
  },
  amountInput: {
    flex: 1,
    fontFamily: FONTS.monoSemiBold,
    fontSize: 18,
  },
  modalErr: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
