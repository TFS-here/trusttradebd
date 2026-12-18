import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import {
  ArrowLeft,
  CreditCard,
  Package,
  ShieldCheck,
  Wallet as WalletIcon,
} from 'lucide-react-native';
import {
  orderApi,
  paymentApi,
  walletApi,
  type ApiAxiosError,
} from '@/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useFeedback } from '@/context/FeedbackContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';
import { formatBDT } from '@/utils/format';
import { getSafeImageUrl } from '@/utils/safeUrl';

type PaymentChoice = 'wallet' | 'sslcommerz';

export default function CheckoutScreen() {
  const { palette } = useTheme();
  const { user, refreshUser } = useAuth();
  const { items, totalAmount, clearCart } = useCart();
  const { toast } = useFeedback();
  const router = useRouter();

  const [fullName, setFullName] = useState(user?.name || '');
  const [address, setAddress] = useState(user?.address || '');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [phone, setPhone] = useState(user?.phone || '');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [paymentMethod, setPaymentMethod] = useState<PaymentChoice>('wallet');
  const [availableBalance, setAvailableBalance] = useState<number>(
    user?.wallet?.availableBalance ?? 0
  );
  const [loadingWallet, setLoadingWallet] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    let active = true;
    walletApi
      .getBalance()
      .then(({ data }) => {
        if (!active) return;
        setAvailableBalance(data.data.wallet.availableBalance ?? 0);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingWallet(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (items.length === 0) {
    return (
      <ScreenContainer contentStyle={styles.emptyCenter}>
        <Text style={[styles.emptyTitle, { color: palette.inkPrimary }]}>
          No items in cart
        </Text>
        <Button
          title="Browse Marketplace"
          onPress={() => router.replace('/(buyer)')}
        />
      </ScreenContainer>
    );
  }

  const hasWalletFunds = availableBalance >= totalAmount;

  const validate = (): boolean => {
    const err: Record<string, string> = {};
    if (!fullName.trim()) err.fullName = 'Enter recipient full name.';
    if (!address.trim()) err.address = 'Enter a street address for delivery.';
    if (!city.trim()) err.city = 'Enter city.';
    if (!phone.trim()) err.phone = 'Enter a contact phone number.';
    setFieldErrors(err);
    return Object.keys(err).length === 0;
  };

  const handlePlaceOrder = async () => {
    if (!validate()) return;

    const payload = {
      items: items.map((i) => ({ productId: i._id, quantity: i.quantity })),
      shippingAddress: {
        fullName: fullName.trim(),
        address: address.trim(),
        city: city.trim(),
        district: district.trim() || undefined,
        postalCode: postalCode.trim() || undefined,
        phone: phone.trim(),
      },
    };

    if (paymentMethod === 'wallet') {
      if (!hasWalletFunds) {
        setApiError(
          `Insufficient wallet balance. Need ${formatBDT(totalAmount)}, available ${formatBDT(availableBalance)}.`
        );
        return;
      }

      setApiError('');
      setSubmitting(true);
      try {
        await orderApi.place(payload);
        clearCart();
        await refreshUser().catch(() => {});
        toast.success('Order placed and funds locked in escrow!');
        router.replace('/(buyer)/orders');
      } catch (err) {
        const apiErr = err as ApiAxiosError;
        setApiError(apiErr.friendlyMessage || 'Could not place order.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // SSLCommerz gateway checkout flow:
    setApiError('');
    setSubmitting(true);
    try {
      const created = await orderApi.createForPayment(payload);
      const orderId = created.data.data.order._id;
      const initiated = await paymentApi.initiate(orderId);
      const gatewayUrl =
        initiated.data.data?.GatewayPageURL || initiated.data.GatewayPageURL;

      if (!gatewayUrl) {
        throw new Error('Unable to start the payment session right now. Please try again.');
      }

      router.replace({
        pathname: '/sslcommerz-webview',
        params: {
          gatewayUrl,
          mode: 'order',
          orderId,
        },
      });
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      setApiError(apiErr.friendlyMessage || apiErr.message || 'Gateway checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer
      scroll
      keyboardAvoiding
      edges={['top', 'left', 'right', 'bottom']}
      contentStyle={styles.scroll}
    >
      {/* Top Bar */}
      <View style={styles.topRow}>
        <Pressable
          onPress={() => router.back()}
          style={[
            styles.backBtn,
            { backgroundColor: palette.surface, borderColor: palette.borderHairline },
          ]}
        >
          <ArrowLeft size={18} color={palette.inkPrimary} />
        </Pressable>
        <View>
          <Text style={[styles.heading, { color: palette.inkPrimary }]}>Escrow Checkout</Text>
          <Text style={[styles.subHeading, { color: palette.inkTertiary }]}>
            Funds stay locked until delivery verification
          </Text>
        </View>
      </View>

      {/* Shipping Form Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.borderHairline },
        ]}
      >
        <Text style={[styles.cardTitle, { color: palette.inkPrimary }]}>
          Shipping Address
        </Text>

        <Input
          label="Full Name"
          placeholder="Rahim Uddin"
          value={fullName}
          onChangeText={setFullName}
          error={fieldErrors.fullName}
        />

        <Input
          label="Street Address"
          placeholder="House 12, Road 5, Block C"
          value={address}
          onChangeText={setAddress}
          error={fieldErrors.address}
        />

        <View style={styles.row2}>
          <Input
            label="City"
            placeholder="Dhaka"
            value={city}
            onChangeText={setCity}
            error={fieldErrors.city}
            containerStyle={styles.halfCol}
          />
          <Input
            label="District (opt)"
            placeholder="Dhaka"
            value={district}
            onChangeText={setDistrict}
            containerStyle={styles.halfCol}
          />
        </View>

        <View style={styles.row2}>
          <Input
            label="Postal Code (opt)"
            placeholder="1207"
            value={postalCode}
            onChangeText={setPostalCode}
            keyboardType="number-pad"
            containerStyle={styles.halfCol}
          />
          <Input
            label="Phone Number"
            placeholder="01XXXXXXXXX"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            error={fieldErrors.phone}
            containerStyle={styles.halfCol}
          />
        </View>
      </View>

      {/* Payment Method Selector */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.borderHairline },
        ]}
      >
        <Text style={[styles.cardTitle, { color: palette.inkPrimary }]}>Payment Method</Text>

        <Pressable
          onPress={() => {
            setPaymentMethod('wallet');
            setApiError('');
          }}
          style={[
            styles.methodOption,
            {
              backgroundColor:
                paymentMethod === 'wallet' ? palette.surfaceRaised : palette.surfaceSunken,
              borderColor:
                paymentMethod === 'wallet' ? palette.brand : palette.borderHairline,
            },
          ]}
        >
          <WalletIcon size={18} color={palette.brandLight} />
          <View style={styles.methodBody}>
            <Text style={[styles.methodTitle, { color: palette.inkPrimary }]}>
              Pay with Escrow Wallet
            </Text>
            <Text style={[styles.methodSub, { color: palette.inkSecondary }]}>
              {loadingWallet
                ? 'Checking balance...'
                : `Available: ${formatBDT(availableBalance)}${
                    hasWalletFunds ? ' (Sufficient)' : ' (Insufficient)'
                  }`}
            </Text>
          </View>
        </Pressable>

        {paymentMethod === 'wallet' && !loadingWallet && !hasWalletFunds && (
          <View
            style={[
              styles.insufficientBox,
              { backgroundColor: palette.statusHoldSoft, borderColor: palette.statusHold },
            ]}
          >
            <Text style={[styles.insufficientText, { color: palette.statusHoldText }]}>
              Need {formatBDT(totalAmount - availableBalance)} more in your wallet, or switch
              to SSLCommerz below.
            </Text>
            <Button
              title="Top up Wallet"
              size="sm"
              variant="secondary"
              onPress={() => router.push('/(buyer)/wallet')}
            />
          </View>
        )}

        <Pressable
          onPress={() => {
            setPaymentMethod('sslcommerz');
            setApiError('');
          }}
          style={[
            styles.methodOption,
            {
              backgroundColor:
                paymentMethod === 'sslcommerz'
                  ? palette.surfaceRaised
                  : palette.surfaceSunken,
              borderColor:
                paymentMethod === 'sslcommerz' ? palette.seal : palette.borderHairline,
            },
          ]}
        >
          <CreditCard size={18} color={palette.seal} />
          <View style={styles.methodBody}>
            <Text style={[styles.methodTitle, { color: palette.inkPrimary }]}>
              Pay via SSLCommerz Gateway
            </Text>
            <Text style={[styles.methodSub, { color: palette.inkSecondary }]}>
              bKash, Nagad, Visa/Mastercard, Net Banking
            </Text>
          </View>
        </Pressable>
      </View>

      {/* Order Summary */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.borderHairline },
        ]}
      >
        <Text style={[styles.cardTitle, { color: palette.inkPrimary }]}>
          Order Summary ({items.length} item{items.length === 1 ? '' : 's'})
        </Text>

        {items.map((item) => {
          const img = getSafeImageUrl(item.image);
          return (
            <View
              key={item._id}
              style={[styles.lineItem, { borderBottomColor: palette.borderHairline }]}
            >
              <View style={[styles.lineThumb, { backgroundColor: palette.surfaceRaised }]}>
                {img ? (
                  <Image source={{ uri: img }} style={styles.thumbImg} contentFit="cover" />
                ) : (
                  <Package size={18} color={palette.inkTertiary} />
                )}
              </View>
              <View style={styles.lineMid}>
                <Text numberOfLines={1} style={[styles.lineTitle, { color: palette.inkPrimary }]}>
                  {item.title}
                </Text>
                <Text style={[styles.lineQty, { color: palette.inkTertiary }]}>
                  Qty {item.quantity} × {formatBDT(item.price)}
                </Text>
              </View>
              <Text style={[styles.lineTotal, { color: palette.inkPrimary }]}>
                {formatBDT(item.price * item.quantity)}
              </Text>
            </View>
          );
        })}

        <View style={styles.totalSummaryRow}>
          <Text style={[styles.totalLabel, { color: palette.inkSecondary }]}>Order Total</Text>
          <Text style={[styles.totalAmount, { color: palette.inkPrimary }]}>
            {formatBDT(totalAmount)}
          </Text>
        </View>
      </View>

      {apiError ? (
        <View
          style={[
            styles.apiErrBox,
            { backgroundColor: palette.statusHoldSoft, borderColor: palette.statusHold },
          ]}
        >
          <Text style={[styles.apiErrText, { color: palette.statusHoldText }]}>
            {apiError}
          </Text>
        </View>
      ) : null}

      <Button
        title={
          paymentMethod === 'wallet'
            ? `Lock ${formatBDT(totalAmount)} & Place Order`
            : `Proceed to SSLCommerz (${formatBDT(totalAmount)})`
        }
        size="lg"
        loading={submitting}
        disabled={paymentMethod === 'wallet' && !hasWalletFunds}
        onPress={handlePlaceOrder}
        leftIcon={<ShieldCheck size={17} color={palette.white} />}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  emptyCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 14,
  },
  emptyTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 18,
  },
  scroll: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    fontFamily: FONTS.sansBold,
    fontSize: 20,
  },
  subHeading: {
    fontFamily: FONTS.sans,
    fontSize: 12,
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
    marginBottom: 4,
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  halfCol: {
    flex: 1,
  },
  methodOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderRadius: RADII.md,
    padding: 12,
  },
  methodBody: {
    flex: 1,
    gap: 2,
  },
  methodTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
  methodSub: {
    fontFamily: FONTS.sans,
    fontSize: 12,
  },
  insufficientBox: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    gap: 10,
  },
  insufficientText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12.5,
  },
  lineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  lineThumb: {
    width: 44,
    height: 44,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  lineMid: {
    flex: 1,
    gap: 2,
  },
  lineTitle: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13.5,
  },
  lineQty: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
  },
  lineTotal: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 13.5,
  },
  totalSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
  },
  totalLabel: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 15,
  },
  totalAmount: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 20,
  },
  apiErrBox: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
  },
  apiErrText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
});
