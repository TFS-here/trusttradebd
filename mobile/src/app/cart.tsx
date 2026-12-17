import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import {
  ArrowLeft,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Trash2,
} from 'lucide-react-native';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { useCart, type CartItem } from '@/context/CartContext';
import { useFeedback } from '@/context/FeedbackContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';
import { formatBDT } from '@/utils/format';
import { getSafeImageUrl } from '@/utils/safeUrl';

export default function CartScreen() {
  const { palette } = useTheme();
  const { user } = useAuth();
  const { items, totalAmount, sellerInfo, updateQuantity, removeItem, clearCart } =
    useCart();
  const { confirm, toast } = useFeedback();
  const router = useRouter();

  const sellerName =
    typeof sellerInfo === 'object' && sellerInfo !== null
      ? sellerInfo.sellerProfile?.shopName || sellerInfo.name
      : 'Verified Seller';

  const handleClear = async () => {
    const ok = await confirm({
      title: 'Clear cart',
      message: 'Remove all items from your escrow cart?',
      confirmLabel: 'Clear',
      danger: true,
    });
    if (ok) clearCart();
  };

  const handleCheckout = () => {
    if (!user) {
      toast.info('Sign in to complete checkout');
      router.push('/(auth)/login');
      return;
    }
    router.push('/checkout');
  };

  const renderItem = ({ item }: { item: CartItem }) => {
    const imgUrl = getSafeImageUrl(item.image);
    const maxQty = Math.min(10, Math.max(1, item.stock));

    return (
      <View
        style={[
          styles.itemCard,
          { backgroundColor: palette.surface, borderColor: palette.borderHairline },
        ]}
      >
        <View style={[styles.thumbBox, { backgroundColor: palette.surfaceRaised }]}>
          {imgUrl ? (
            <Image source={{ uri: imgUrl }} style={styles.thumbImg} contentFit="cover" />
          ) : (
            <Package size={22} color={palette.inkTertiary} />
          )}
        </View>

        <View style={styles.itemBody}>
          <Text numberOfLines={2} style={[styles.itemTitle, { color: palette.inkPrimary }]}>
            {item.title}
          </Text>
          <Text style={[styles.itemPrice, { color: palette.inkSecondary }]}>
            {formatBDT(item.price)} each
          </Text>

          <View style={styles.itemFooter}>
            <View
              style={[
                styles.stepper,
                { backgroundColor: palette.surfaceRaised, borderColor: palette.border },
              ]}
            >
              <Pressable
                onPress={() => updateQuantity(item._id, item.quantity - 1)}
                style={styles.stepBtn}
              >
                <Minus size={14} color={palette.inkPrimary} />
              </Pressable>
              <Text style={[styles.stepNum, { color: palette.inkPrimary }]}>
                {item.quantity}
              </Text>
              <Pressable
                onPress={() => updateQuantity(item._id, Math.min(maxQty, item.quantity + 1))}
                disabled={item.quantity >= maxQty}
                style={styles.stepBtn}
              >
                <Plus
                  size={14}
                  color={
                    item.quantity >= maxQty ? palette.inkTertiary : palette.inkPrimary
                  }
                />
              </Pressable>
            </View>

            <Pressable onPress={() => removeItem(item._id)} hitSlop={8}>
              <Trash2 size={17} color={palette.statusHoldText} />
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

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
        <Text style={[styles.topTitle, { color: palette.inkPrimary }]}>Escrow Cart</Text>
        {items.length > 0 ? (
          <Pressable onPress={handleClear}>
            <Text style={[styles.clearText, { color: palette.statusHoldText }]}>Clear</Text>
          </Pressable>
        ) : (
          <View style={styles.topSpacer} />
        )}
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyWrap}>
          <View
            style={[
              styles.emptyIcon,
              { backgroundColor: palette.surface, borderColor: palette.borderHairline },
            ]}
          >
            <ShoppingCart size={28} color={palette.inkTertiary} />
          </View>
          <Text style={[styles.emptyTitle, { color: palette.inkPrimary }]}>
            Your cart is empty
          </Text>
          <Text style={[styles.emptySub, { color: palette.inkSecondary }]}>
            Browse verified products and add items from a seller to begin an escrow-secured
            order.
          </Text>
          <Button
            title="Browse Marketplace"
            onPress={() => router.replace('/(buyer)')}
          />
        </View>
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(item) => item._id}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={
              <View
                style={[
                  styles.sellerBanner,
                  { backgroundColor: palette.brandSoft, borderColor: palette.brand },
                ]}
              >
                <ShieldCheck size={17} color={palette.brandLight} />
                <Text style={[styles.sellerBannerText, { color: palette.inkPrimary }]}>
                  Single-seller escrow order with{' '}
                  <Text style={{ fontFamily: FONTS.sansSemiBold }}>{sellerName}</Text>
                </Text>
              </View>
            }
            renderItem={renderItem}
          />

          <View
            style={[
              styles.checkoutBar,
              { backgroundColor: palette.surface, borderTopColor: palette.borderHairline },
            ]}
          >
            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: palette.inkSecondary }]}>
                Order Subtotal
              </Text>
              <Text style={[styles.totalValue, { color: palette.inkPrimary }]}>
                {formatBDT(totalAmount)}
              </Text>
            </View>
            <Button
              title="Proceed to Escrow Checkout"
              size="lg"
              onPress={handleCheckout}
            />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  topTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 16,
  },
  clearText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13.5,
  },
  topSpacer: {
    width: 38,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: RADII.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 18,
  },
  emptySub: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 6,
  },
  listContent: {
    padding: 14,
    gap: 12,
  },
  sellerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 11,
  },
  sellerBannerText: {
    flex: 1,
    fontFamily: FONTS.sans,
    fontSize: 12.5,
  },
  itemCard: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 12,
    gap: 12,
  },
  thumbBox: {
    width: 76,
    height: 76,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  itemBody: {
    flex: 1,
    gap: 4,
  },
  itemTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
    lineHeight: 19,
  },
  itemPrice: {
    fontFamily: FONTS.mono,
    fontSize: 12.5,
  },
  itemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.sm,
    height: 32,
  },
  stepBtn: {
    width: 28,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 13,
    minWidth: 22,
    textAlign: 'center',
  },
  checkoutBar: {
    borderTopWidth: 1,
    padding: 16,
    gap: 12,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 14,
  },
  totalValue: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 20,
  },
});
