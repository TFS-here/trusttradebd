import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import {
  ArrowLeft,
  Check,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Star,
} from 'lucide-react-native';
import { productApi, type ApiAxiosError } from '@/api';
import { ProductCard } from '@/components/product/ProductCard';
import { StockBadge } from '@/components/product/StockBadge';
import { QASection } from '@/components/review/QASection';
import { ReviewSection } from '@/components/review/ReviewSection';
import { WriteReview } from '@/components/review/WriteReview';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useFeedback } from '@/context/FeedbackContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';
import type { Product } from '@/types/models';
import { formatBDT } from '@/utils/format';
import { getSafeImageUrl } from '@/utils/safeUrl';

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function ProductDetailScreen() {
  const { palette } = useTheme();
  const { user } = useAuth();
  const { totalItems, addItem } = useCart();
  const { toast } = useFeedback();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const productId = typeof params.id === 'string' ? params.id : '';

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addedRecently, setAddedRecently] = useState(false);
  const [reviewRefreshSignal, setReviewRefreshSignal] = useState(0);

  const loadProduct = useCallback(async (showSpinner = true) => {
    if (!productId) return;
    if (showSpinner) setLoading(true);
    try {
      const { data } = await productApi.getById(productId);
      setProduct(data.data.product);
      setRelated(data.data.related || []);
      setSelectedImage(0);
      setQuantity(1);
      setErrorMsg('');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      setErrorMsg(apiErr.friendlyMessage || 'Product not found.');
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    if (!productId) return;
    let active = true;

    (async () => {
      try {
        const { data } = await productApi.getById(productId);
        if (!active) return;
        setProduct(data.data.product);
        setRelated(data.data.related || []);
        setSelectedImage(0);
        setQuantity(1);
        setErrorMsg('');
      } catch (err) {
        if (!active) return;
        const apiErr = err as ApiAxiosError;
        setErrorMsg(apiErr.friendlyMessage || 'Product not found.');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [productId]);

  const handleAdd = (goCart = false) => {
    if (!product) return;
    if (product.stock <= 0 || product.isActive === false) return;

    if (!user) {
      toast.info('Sign in to purchase items');
      router.push('/(auth)/login');
      return;
    }
    if (user.role !== 'buyer') {
      toast.error('Sellers and admins cannot buy products.');
      return;
    }

    const { replaced } = addItem(product, quantity);
    if (replaced) {
      toast.info('Cart updated to this seller (single-seller escrow rule)');
    } else if (!goCart) {
      toast.success('Added to cart');
    }

    setAddedRecently(true);
    setTimeout(() => setAddedRecently(false), 1800);

    if (goCart) {
      router.push('/cart');
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.centerScreen, { backgroundColor: palette.canvas }]}>
        <ActivityIndicator size="large" color={palette.brandLight} />
      </SafeAreaView>
    );
  }

  if (errorMsg || !product) {
    return (
      <SafeAreaView style={[styles.centerScreen, { backgroundColor: palette.canvas }]}>
        <Text style={[styles.errorHeading, { color: palette.inkPrimary }]}>
          {errorMsg || 'Product unavailable'}
        </Text>
        <Button title="Back to Marketplace" variant="secondary" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const safeImages = (product.images || [])
    .map((img) => getSafeImageUrl(img))
    .filter((u): u is string => Boolean(u));

  const isOutOfStock = product.stock <= 0 || product.isActive === false;
  const maxQty = Math.min(10, Math.max(1, product.stock));
  const sellerObj = typeof product.seller === 'object' ? product.seller : null;
  const sellerId = typeof product.seller === 'string' ? product.seller : sellerObj?._id;
  const sellerName = sellerObj?.sellerProfile?.shopName || sellerObj?.name || 'Verified Seller';
  const sellerVerified = Boolean(sellerObj?.isVerified || sellerObj?.sellerProfile?.isVerified);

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

        <Text numberOfLines={1} style={[styles.topTitle, { color: palette.inkPrimary }]}>
          {product.title}
        </Text>

        <Pressable
          onPress={() => router.push('/cart')}
          style={[
            styles.iconBtn,
            { backgroundColor: palette.surfaceRaised, borderColor: palette.borderHairline },
          ]}
        >
          <ShoppingCart size={18} color={palette.inkPrimary} />
          {totalItems > 0 && (
            <View style={[styles.cartBadge, { backgroundColor: palette.seal }]}>
              <Text style={styles.cartBadgeText}>{totalItems > 9 ? '9+' : totalItems}</Text>
            </View>
          )}
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Image Carousel */}
        <View style={[styles.galleryWrap, { backgroundColor: palette.surfaceRaised }]}>
          {safeImages.length > 0 ? (
            <>
              <Image
                source={{ uri: safeImages[selectedImage] || safeImages[0] }}
                style={styles.heroImage}
                contentFit="cover"
                transition={150}
              />
              {safeImages.length > 1 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.thumbRow}
                >
                  {safeImages.map((uri, idx) => (
                    <Pressable
                      key={`${uri}-${idx}`}
                      onPress={() => setSelectedImage(idx)}
                      style={[
                        styles.thumbItem,
                        {
                          borderColor:
                            idx === selectedImage ? palette.brandLight : palette.border,
                          borderWidth: idx === selectedImage ? 2 : 1,
                        },
                      ]}
                    >
                      <Image source={{ uri }} style={styles.thumbImg} contentFit="cover" />
                    </Pressable>
                  ))}
                </ScrollView>
              )}
            </>
          ) : (
            <View style={styles.noImageBox}>
              <Package size={44} color={palette.inkTertiary} />
            </View>
          )}
        </View>

        <View style={styles.bodyPad}>
          {/* Badges + Title */}
          <View style={styles.badgeRow}>
            <Badge
              label={product.category.toUpperCase()}
              textColor={palette.inkSecondary}
              bgColor={palette.surfaceRaised}
              borderColor={palette.borderHairline}
              mono
            />
            <StockBadge stock={product.stock} showCount />
          </View>

          <Text style={[styles.title, { color: palette.inkPrimary }]}>{product.title}</Text>

          <View style={styles.priceRatingRow}>
            <Text style={[styles.price, { color: palette.inkPrimary }]}>
              {formatBDT(product.price)}
            </Text>

            {(product.reviewCount ?? 0) > 0 && (
              <View style={styles.ratingPill}>
                <Star size={14} color={palette.seal} fill={palette.seal} />
                <Text style={[styles.ratingLabel, { color: palette.inkSecondary }]}>
                  {(product.rating ?? 0).toFixed(1)} ({product.reviewCount} review
                  {product.reviewCount === 1 ? '' : 's'})
                </Text>
              </View>
            )}
          </View>

          {/* Seller Card */}
          <View
            style={[
              styles.sellerCard,
              { backgroundColor: palette.surface, borderColor: palette.borderHairline },
            ]}
          >
            <View style={styles.sellerInfo}>
              <Text style={[styles.sellerSub, { color: palette.inkTertiary }]}>Sold by</Text>
              <Text style={[styles.sellerName, { color: palette.inkPrimary }]}>
                {sellerName}
              </Text>
            </View>
            {sellerVerified && (
              <View style={styles.verifiedTag}>
                <ShieldCheck size={16} color={palette.seal} />
                <Text style={[styles.verifiedText, { color: palette.brandLight }]}>
                  Verified
                </Text>
              </View>
            )}
          </View>

          {/* Escrow Vault Protection Note */}
          <View
            style={[
              styles.escrowBox,
              { backgroundColor: palette.brandSoft, borderColor: palette.brand },
            ]}
          >
            <ShieldCheck size={18} color={palette.brandLight} />
            <Text style={[styles.escrowText, { color: palette.inkPrimary }]}>
              Escrow Protected: Payment stays locked in TrustTrade Vault until courier
              delivery and your 24-hour unboxing dispute window clear.
            </Text>
          </View>

          {/* Description */}
          <View style={[styles.sectionBlock, { borderTopColor: palette.borderHairline }]}>
            <Text style={[styles.sectionTitle, { color: palette.inkPrimary }]}>
              Description
            </Text>
            <Text style={[styles.description, { color: palette.inkSecondary }]}>
              {product.description}
            </Text>
          </View>

          {/* Write Review + Reviews */}
          <View style={[styles.sectionBlock, { borderTopColor: palette.borderHairline }]}>
            <Text style={[styles.sectionTitle, { color: palette.inkPrimary }]}>
              Customer Reviews
            </Text>
            <WriteReview
              productId={product._id}
              onSubmitted={() => {
                setReviewRefreshSignal((n) => n + 1);
                loadProduct();
              }}
            />
            <ReviewSection
              productId={product._id}
              avgRating={product.rating ?? 0}
              reviewCount={product.reviewCount ?? 0}
              sellerId={sellerId}
              refreshSignal={reviewRefreshSignal}
            />
          </View>

          {/* Q&A */}
          <View style={[styles.sectionBlock, { borderTopColor: palette.borderHairline }]}>
            <QASection productId={product._id} sellerId={sellerId} />
          </View>

          {/* Related Products */}
          {related.length > 0 && (
            <View style={[styles.sectionBlock, { borderTopColor: palette.borderHairline }]}>
              <Text style={[styles.sectionTitle, { color: palette.inkPrimary }]}>
                Related Products
              </Text>
              <FlatList
                horizontal
                data={related}
                keyExtractor={(item) => item._id}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.relatedList}
                renderItem={({ item }) => (
                  <ProductCard
                    product={item}
                    width={168}
                    onPress={() =>
                      router.replace({ pathname: '/product/[id]', params: { id: item._id } })
                    }
                  />
                )}
              />
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Sticky Checkout Bar */}
      <View
        style={[
          styles.stickyFooter,
          { backgroundColor: palette.surface, borderTopColor: palette.borderHairline },
        ]}
      >
        {isOutOfStock ? (
          <Button title="Out of Stock" disabled variant="secondary" style={styles.fullBtn} />
        ) : (
          <View style={styles.footerInner}>
            <View
              style={[
                styles.qtyStepper,
                { backgroundColor: palette.surfaceRaised, borderColor: palette.border },
              ]}
            >
              <Pressable
                onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                style={styles.qtyBtn}
              >
                <Minus
                  size={15}
                  color={quantity <= 1 ? palette.inkTertiary : palette.inkPrimary}
                />
              </Pressable>
              <Text style={[styles.qtyText, { color: palette.inkPrimary }]}>{quantity}</Text>
              <Pressable
                onPress={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                disabled={quantity >= maxQty}
                style={styles.qtyBtn}
              >
                <Plus
                  size={15}
                  color={quantity >= maxQty ? palette.inkTertiary : palette.inkPrimary}
                />
              </Pressable>
            </View>

            <Button
              title={addedRecently ? 'Added' : 'Add to Cart'}
              variant="secondary"
              leftIcon={
                addedRecently ? (
                  <Check size={15} color={palette.brandLight} />
                ) : (
                  <ShoppingCart size={15} color={palette.inkPrimary} />
                )
              }
              onPress={() => handleAdd(false)}
              style={styles.actionBtn}
            />

            <Button
              title="Buy Now"
              onPress={() => handleAdd(true)}
              style={styles.actionBtn}
            />
          </View>
        )}
      </View>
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
  errorHeading: {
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
  topTitle: {
    flex: 1,
    fontFamily: FONTS.sansSemiBold,
    fontSize: 15,
  },
  cartBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadgeText: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 10,
    color: '#0D110F',
  },
  scrollContent: {
    paddingBottom: 24,
  },
  galleryWrap: {
    width: '100%',
  },
  heroImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_WIDTH * 0.85,
  },
  noImageBox: {
    width: SCREEN_WIDTH,
    height: SCREEN_WIDTH * 0.72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbRow: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  thumbItem: {
    width: 56,
    height: 56,
    borderRadius: RADII.sm,
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  bodyPad: {
    padding: 16,
    gap: 14,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  title: {
    fontFamily: FONTS.sansBold,
    fontSize: 22,
    lineHeight: 28,
  },
  priceRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  price: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 26,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  ratingLabel: {
    fontFamily: FONTS.mono,
    fontSize: 12.5,
  },
  sellerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
  },
  sellerInfo: {
    gap: 2,
  },
  sellerSub: {
    fontFamily: FONTS.sans,
    fontSize: 11.5,
  },
  sellerName: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14.5,
  },
  verifiedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  verifiedText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12.5,
  },
  escrowBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
  },
  escrowText: {
    flex: 1,
    fontFamily: FONTS.sans,
    fontSize: 12.5,
    lineHeight: 18,
  },
  sectionBlock: {
    borderTopWidth: 1,
    paddingTop: 16,
    gap: 10,
  },
  sectionTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 17,
  },
  description: {
    fontFamily: FONTS.sans,
    fontSize: 14.5,
    lineHeight: 22,
  },
  relatedList: {
    gap: 12,
    paddingTop: 4,
  },
  stickyFooter: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  fullBtn: {
    width: '100%',
  },
  footerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.md,
    height: 42,
  },
  qtyBtn: {
    width: 32,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 14,
    minWidth: 22,
    textAlign: 'center',
  },
  actionBtn: {
    flex: 1,
  },
});
