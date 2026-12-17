import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, Check, Clock } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { FONTS, RADII } from '../../theme/tokens';
import type { EscrowEvent, EscrowState } from '../../types/models';

const HAPPY_STEPS = [
  { key: 'PAID', label: 'Paid' },
  { key: 'LOCKED', label: 'Locked' },
  { key: 'SHIPPED', label: 'Shipped' },
  { key: 'DELIVERED', label: 'Delivered' },
  { key: 'RELEASED', label: 'Released' },
] as const;

interface EscrowTrackerProps {
  status: EscrowState;
  escrowHistory?: EscrowEvent[];
  escrowReleaseDate?: string;
  createdAt?: string;
}

function pad2(n: number): string {
  return String(Math.max(0, n)).padStart(2, '0');
}

function formatCountdown(targetIso?: string): { text: string; expired: boolean } {
  if (!targetIso) return { text: '00:00:00', expired: true };
  const diff = new Date(targetIso).getTime() - Date.now();
  if (Number.isNaN(diff) || diff <= 0) return { text: '00:00:00', expired: true };
  const hours = Math.floor(diff / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  return { text: `${pad2(hours)}:${pad2(mins)}:${pad2(secs)}`, expired: false };
}

export const EscrowTracker: React.FC<EscrowTrackerProps> = ({
  status,
  escrowHistory = [],
  escrowReleaseDate,
}) => {
  const { palette } = useTheme();
  const [countdown, setCountdown] = useState(() => formatCountdown(escrowReleaseDate));

  useEffect(() => {
    if (status !== 'DELIVERED' || !escrowReleaseDate) return;
    const interval = setInterval(() => {
      setCountdown(formatCountdown(escrowReleaseDate));
    }, 1000);
    return () => clearInterval(interval);
  }, [status, escrowReleaseDate]);

  const isException = ['ON_HOLD', 'REFUNDED', 'RETURNED', 'EXPIRED', 'PENDING_PAYMENT'].includes(
    status
  );

  const activeHappyIndex = (() => {
    switch (status) {
      case 'PENDING_PAYMENT':
        return -1;
      case 'LOCKED':
        return 1;
      case 'SHIPPED':
        return 2;
      case 'DELIVERED':
        return 3;
      case 'RELEASED':
        return 4;
      default:
        return 2;
    }
  })();

  const exceptionBanner = (() => {
    switch (status) {
      case 'ON_HOLD':
        return {
          title: 'Dispute Opened — Escrow Frozen',
          desc: 'Payment is held securely while admin reviews the unboxing video evidence.',
          color: palette.statusHoldText,
          bg: palette.statusHoldSoft,
          border: palette.statusHold,
        };
      case 'REFUNDED':
        return {
          title: 'Order Refunded',
          desc: 'Full order funds have been returned to the buyer wallet.',
          color: palette.inkSecondary,
          bg: palette.surfaceRaised,
          border: palette.border,
        };
      case 'RETURNED':
        return {
          title: 'Order Returned & Refunded',
          desc: 'Parcel returned and buyer wallet refunded.',
          color: palette.inkSecondary,
          bg: palette.surfaceRaised,
          border: palette.border,
        };
      case 'EXPIRED':
        return {
          title: 'Payment Window Expired',
          desc: 'Gateway payment was not completed before timeout.',
          color: palette.inkTertiary,
          bg: palette.surfaceRaised,
          border: palette.borderHairline,
        };
      case 'PENDING_PAYMENT':
        return {
          title: 'Awaiting Gateway Confirmation',
          desc: 'Complete SSLCommerz payment to lock funds in escrow.',
          color: palette.seal,
          bg: palette.sealSoft,
          border: palette.seal,
        };
      default:
        return null;
    }
  })();

  const latestNote =
    escrowHistory.length > 0 ? escrowHistory[escrowHistory.length - 1]?.note : undefined;

  return (
    <View style={styles.container}>
      {exceptionBanner ? (
        <View
          style={[
            styles.banner,
            {
              backgroundColor: exceptionBanner.bg,
              borderColor: exceptionBanner.border,
            },
          ]}
        >
          <AlertTriangle size={17} color={exceptionBanner.color} />
          <View style={styles.bannerBody}>
            <Text style={[styles.bannerTitle, { color: exceptionBanner.color }]}>
              {exceptionBanner.title}
            </Text>
            <Text style={[styles.bannerDesc, { color: palette.inkSecondary }]}>
              {exceptionBanner.desc}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Horizontal 5-step Ledger */}
      <View style={styles.stepsRow}>
        {HAPPY_STEPS.map((step, index) => {
          const isDone =
            !isException &&
            (activeHappyIndex > index || status === 'RELEASED');
          const isCurrent = !isException && activeHappyIndex === index && status !== 'RELEASED';

          const circleBg = isDone
            ? palette.brand
            : isCurrent
              ? palette.sealSoft
              : palette.surfaceRaised;
          const circleBorder = isDone
            ? palette.brand
            : isCurrent
              ? palette.seal
              : palette.border;

          return (
            <View key={step.key} style={styles.stepCol}>
              <View style={styles.trackLineRow}>
                {index > 0 ? (
                  <View
                    style={[
                      styles.lineSegment,
                      {
                        backgroundColor:
                          isDone || isCurrent ? palette.brand : palette.borderHairline,
                      },
                    ]}
                  />
                ) : (
                  <View style={styles.linePlaceholder} />
                )}

                <View
                  style={[
                    styles.nodeCircle,
                    { backgroundColor: circleBg, borderColor: circleBorder },
                  ]}
                >
                  {isDone ? (
                    <Check size={11} color={palette.white} strokeWidth={2.5} />
                  ) : (
                    <Text
                      style={[
                        styles.stepIndex,
                        { color: isCurrent ? palette.seal : palette.inkTertiary },
                      ]}
                    >
                      {index + 1}
                    </Text>
                  )}
                </View>

                {index < HAPPY_STEPS.length - 1 ? (
                  <View
                    style={[
                      styles.lineSegment,
                      {
                        backgroundColor: isDone ? palette.brand : palette.borderHairline,
                      },
                    ]}
                  />
                ) : (
                  <View style={styles.linePlaceholder} />
                )}
              </View>

              <Text
                numberOfLines={1}
                style={[
                  styles.stepLabel,
                  {
                    color:
                      isDone || isCurrent ? palette.inkPrimary : palette.inkTertiary,
                  },
                ]}
              >
                {step.label}
              </Text>
            </View>
          );
        })}
      </View>

      {/* 24h inspection countdown on DELIVERED */}
      {status === 'DELIVERED' && escrowReleaseDate ? (
        <View
          style={[
            styles.countdownCard,
            { backgroundColor: palette.statusDeliveredSoft, borderColor: palette.statusDelivered },
          ]}
        >
          <Clock size={16} color={palette.statusDelivered} />
          <View style={styles.countdownBody}>
            <Text style={[styles.countdownTitle, { color: palette.inkPrimary }]}>
              {countdown.expired
                ? '24-hour inspection window closed'
                : '24-hour inspection window active'}
            </Text>
            <Text style={[styles.countdownSub, { color: palette.inkSecondary }]}>
              {countdown.expired
                ? 'Funds are queued for automatic release to the seller.'
                : `Auto-release in ${countdown.text} unless confirmed earlier or disputed.`}
            </Text>
          </View>
        </View>
      ) : null}

      {latestNote ? (
        <Text style={[styles.noteText, { color: palette.inkTertiary }]}>
          Latest log: {latestNote}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
  },
  bannerBody: {
    flex: 1,
    gap: 2,
  },
  bannerTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13.5,
  },
  bannerDesc: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
    lineHeight: 18,
  },
  stepsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  stepCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  trackLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  lineSegment: {
    flex: 1,
    height: 2,
  },
  linePlaceholder: {
    flex: 1,
    height: 2,
  },
  nodeCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIndex: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 10,
  },
  stepLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
    textAlign: 'center',
  },
  countdownCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
  },
  countdownBody: {
    flex: 1,
    gap: 2,
  },
  countdownTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  countdownSub: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    lineHeight: 17,
  },
  noteText: {
    fontFamily: FONTS.sans,
    fontSize: 12,
  },
});
