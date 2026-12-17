import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, Check, Truck } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { FONTS, RADII } from '../../theme/tokens';
import type { CourierStatusEvent } from '../../types/models';
import { formatDateTime } from '../../utils/format';
import { Badge } from '../ui/Badge';

const COURIER_STEPS = [
  { key: 'Pickup Requested', label: 'Pickup requested' },
  { key: 'In Transit', label: 'In transit' },
  { key: 'Delivered', label: 'Delivered' },
] as const;

const RETURN_STATUSES = ['Returning', 'Returned to Seller', 'Partial Delivery'];

interface CourierStatusTimelineProps {
  courierStatus?: string;
  courierStatusHistory?: CourierStatusEvent[];
  trackingNumber?: string;
}

export const CourierStatusTimeline: React.FC<CourierStatusTimelineProps> = ({
  courierStatus,
  courierStatusHistory = [],
  trackingNumber = '',
}) => {
  const { palette } = useTheme();

  if (!courierStatus && courierStatusHistory.length === 0) {
    return null;
  }

  const isReturnStatus = Boolean(courierStatus && RETURN_STATUSES.includes(courierStatus));
  const activeIndex = COURIER_STEPS.findIndex((s) => s.key === courierStatus);

  return (
    <View style={[styles.container, { borderTopColor: palette.borderHairline }]}>
      <View style={styles.headerRow}>
        <View style={styles.titleLeft}>
          <Truck size={16} color={palette.statusShipped} />
          <Text style={[styles.title, { color: palette.inkPrimary }]}>Courier Tracking</Text>
          {trackingNumber ? (
            <Text style={[styles.tracking, { color: palette.inkTertiary }]}>
              #{trackingNumber}
            </Text>
          ) : null}
        </View>

        {courierStatus ? (
          <Badge
            label={courierStatus}
            textColor={
              isReturnStatus
                ? palette.statusHoldText
                : courierStatus === 'Delivered'
                  ? palette.statusDelivered
                  : palette.statusShipped
            }
            bgColor={
              isReturnStatus
                ? palette.statusHoldSoft
                : courierStatus === 'Delivered'
                  ? palette.statusDeliveredSoft
                  : palette.statusShippedSoft
            }
            borderColor={
              isReturnStatus
                ? palette.statusHold
                : courierStatus === 'Delivered'
                  ? palette.statusDelivered
                  : palette.statusShipped
            }
          />
        ) : null}
      </View>

      {isReturnStatus ? (
        <View
          style={[
            styles.warningBox,
            { backgroundColor: palette.statusHoldSoft, borderColor: palette.statusHold },
          ]}
        >
          <AlertTriangle size={16} color={palette.statusHoldText} />
          <Text style={[styles.warningText, { color: palette.inkPrimary }]}>
            Parcel status indicates a return to seller. Open order chat or contact support.
          </Text>
        </View>
      ) : (
        <View style={styles.stepsRow}>
          {COURIER_STEPS.map((step, index) => {
            const isDone = activeIndex > index || courierStatus === 'Delivered';
            const isCurrent = activeIndex === index && courierStatus !== 'Delivered';

            return (
              <View key={step.key} style={styles.stepCol}>
                <View style={styles.lineRow}>
                  {index > 0 ? (
                    <View
                      style={[
                        styles.line,
                        {
                          backgroundColor:
                            isDone || isCurrent
                              ? palette.statusShipped
                              : palette.borderHairline,
                        },
                      ]}
                    />
                  ) : (
                    <View style={styles.lineSpacer} />
                  )}

                  <View
                    style={[
                      styles.circle,
                      {
                        backgroundColor: isDone
                          ? palette.statusDelivered
                          : isCurrent
                            ? palette.statusShippedSoft
                            : palette.surfaceRaised,
                        borderColor: isDone
                          ? palette.statusDelivered
                          : isCurrent
                            ? palette.statusShipped
                            : palette.border,
                      },
                    ]}
                  >
                    {isDone ? (
                      <Check size={11} color={palette.white} strokeWidth={2.5} />
                    ) : (
                      <Text
                        style={[
                          styles.idx,
                          {
                            color: isCurrent
                              ? palette.statusShipped
                              : palette.inkTertiary,
                          },
                        ]}
                      >
                        {index + 1}
                      </Text>
                    )}
                  </View>

                  {index < COURIER_STEPS.length - 1 ? (
                    <View
                      style={[
                        styles.line,
                        {
                          backgroundColor: isDone
                            ? palette.statusShipped
                            : palette.borderHairline,
                        },
                      ]}
                    />
                  ) : (
                    <View style={styles.lineSpacer} />
                  )}
                </View>

                <Text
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
      )}

      {courierStatusHistory.length > 0 && (
        <View style={styles.historyWrap}>
          {courierStatusHistory.slice(-3).reverse().map((ev, idx) => (
            <View key={`${ev.timestamp}-${idx}`} style={styles.historyRow}>
              <Text style={[styles.historyStatus, { color: palette.inkSecondary }]}>
                • {ev.status}
                {ev.note ? ` — ${ev.note}` : ''}
              </Text>
              <Text style={[styles.historyTime, { color: palette.inkTertiary }]}>
                {formatDateTime(ev.timestamp)}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1,
    paddingTop: 14,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  titleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  title: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
  tracking: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 10,
  },
  warningText: {
    flex: 1,
    fontFamily: FONTS.sans,
    fontSize: 12.5,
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
  lineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  line: {
    flex: 1,
    height: 2,
  },
  lineSpacer: {
    flex: 1,
    height: 2,
  },
  circle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  idx: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 10,
  },
  stepLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
    textAlign: 'center',
  },
  historyWrap: {
    gap: 4,
    paddingTop: 4,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  historyStatus: {
    flex: 1,
    fontFamily: FONTS.sans,
    fontSize: 12,
  },
  historyTime: {
    fontFamily: FONTS.mono,
    fontSize: 10.5,
  },
});
