import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Package, ShoppingCart, Star } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { FONTS, RADII } from '../../theme/tokens';
import type { Product } from '../../types/models';
import { formatBDT } from '../../utils/format';
import { getOptimizedImageUrl } from '../../utils/safeUrl';
import { StockBadge } from './StockBadge';

interface ProductCardProps {
  product: Product;
  onPress: () => void;
  onAddToCart?: (product: Product) => void;
  width?: number;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onPress,
  onAddToCart,
  width,
}) => {
  const { palette } = useTheme();
  const isOutOfStock = product.stock <= 0 || product.isActive === false;
  const isLowStock = !isOutOfStock && product.stock > 0 && product.stock <= 5;
  const primaryImage = getOptimizedImageUrl(product.images?.[0], 500);

  const sellerLabel =
    typeof product.seller === 'object' && product.seller !== null
      ? product.seller.sellerProfile?.shopName || product.seller.name
      : undefined;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          width,
          backgroundColor: palette.surface,
          borderColor: isOutOfStock ? palette.borderHairline : palette.border,
          opacity: isOutOfStock ? 0.65 : pressed ? 0.92 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.imageBox,
          {
            backgroundColor: palette.surfaceRaised,
            borderBottomColor: palette.borderHairline,
          },
        ]}
      >
        {primaryImage ? (
          <Image
            source={{ uri: primaryImage }}
            style={styles.image}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={150}
          />
        ) : (
          <View style={styles.placeholder}>
            <Package size={28} color={palette.inkTertiary} />
          </View>
        )}

        {(isOutOfStock || isLowStock) && (
          <View style={styles.badgeOverlay}>
            <StockBadge stock={product.stock} />
          </View>
        )}
      </View>

      <View style={styles.body}>
        {sellerLabel ? (
          <Text
            numberOfLines={1}
            style={[styles.sellerText, { color: palette.inkTertiary }]}
          >
            {sellerLabel}
          </Text>
        ) : null}

        <Text
          numberOfLines={2}
          style={[styles.title, { color: palette.inkPrimary }]}
        >
          {product.title}
        </Text>

        <View style={styles.metaRow}>
          {(product.reviewCount ?? 0) > 0 ? (
            <View style={styles.ratingRow}>
              <Star size={12} color={palette.seal} fill={palette.seal} />
              <Text style={[styles.ratingText, { color: palette.inkSecondary }]}>
                {(product.rating ?? 0).toFixed(1)} ({product.reviewCount})
              </Text>
            </View>
          ) : (
            <Text style={[styles.categoryText, { color: palette.inkTertiary }]}>
              {product.category}
            </Text>
          )}
        </View>

        <View style={styles.footerRow}>
          <Text style={[styles.price, { color: palette.inkPrimary }]}>
            {formatBDT(product.price)}
          </Text>

          {onAddToCart && !isOutOfStock && (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                onAddToCart(product);
              }}
              hitSlop={6}
              style={[
                styles.cartBtn,
                {
                  backgroundColor: palette.brandSoft,
                  borderColor: palette.brand,
                },
              ]}
            >
              <ShoppingCart size={14} color={palette.brandLight} />
            </Pressable>
          )}
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  imageBox: {
    width: '100%',
    aspectRatio: 1,
    borderBottomWidth: 1,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeOverlay: {
    position: 'absolute',
    top: 8,
    left: 8,
  },
  body: {
    padding: 10,
    gap: 5,
    flex: 1,
    justifyContent: 'space-between',
  },
  sellerText: {
    fontFamily: FONTS.sans,
    fontSize: 11,
  },
  title: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13.5,
    lineHeight: 18,
    minHeight: 36,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  categoryText: {
    fontFamily: FONTS.sans,
    fontSize: 11,
    textTransform: 'capitalize',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  price: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 15,
  },
  cartBtn: {
    width: 30,
    height: 30,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
