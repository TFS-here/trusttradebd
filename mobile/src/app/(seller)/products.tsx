import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Edit3, Package, Plus, RefreshCw, Trash2, X } from 'lucide-react-native';
import { productApi, type ApiAxiosError } from '@/api';
import { StockBadge } from '@/components/product/StockBadge';
import { ProductFormModal } from '@/components/seller/ProductFormModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useFeedback } from '@/context/FeedbackContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';
import type { Product } from '@/types/models';
import { formatBDT } from '@/utils/format';
import { getSafeImageUrl } from '@/utils/safeUrl';

export default function SellerProductsScreen() {
  const { palette } = useTheme();
  const { toast, confirm } = useFeedback();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [formVisible, setFormVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [restockProduct, setRestockProduct] = useState<Product | null>(null);
  const [restockQty, setRestockQty] = useState('');
  const [restocking, setRestocking] = useState(false);
  const [restockErr, setRestockErr] = useState('');

  const fetchProducts = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const { data } = await productApi.getMyProducts({ limit: 50 });
      setProducts(data.data.products || []);
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      toast.error(apiErr.friendlyMessage || 'Could not load products.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const { data } = await productApi.getMyProducts({ limit: 50 });
        if (!active) return;
        setProducts(data.data.products || []);
      } catch {
        // Error surfaced on pull-to-refresh if offline.
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleDelete = async (product: Product) => {
    const ok = await confirm({
      title: 'Delete listing',
      message: `Remove "${product.title}" from your shop?`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;

    try {
      await productApi.remove(product._id);
      setProducts((prev) => prev.filter((p) => p._id !== product._id));
      toast.success('Product deleted.');
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      toast.error(apiErr.friendlyMessage || 'Could not delete product.');
    }
  };

  const handleRestockConfirm = async () => {
    if (!restockProduct) return;
    const qty = parseInt(restockQty, 10);
    if (!restockQty || Number.isNaN(qty) || qty < 1) {
      setRestockErr('Enter quantity of at least 1.');
      return;
    }

    setRestockErr('');
    setRestocking(true);
    try {
      const { data } = await productApi.restock(restockProduct._id, qty);
      const updated = data.data.product;
      setProducts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
      setRestockProduct(null);
      setRestockQty('');
      toast.success(`Added ${qty} units to stock.`);
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      setRestockErr(apiErr.friendlyMessage || 'Restock failed.');
    } finally {
      setRestocking(false);
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: palette.canvas }]}
    >
      <View
        style={[
          styles.topBar,
          { backgroundColor: palette.surface, borderBottomColor: palette.borderHairline },
        ]}
      >
        <View>
          <Text style={[styles.title, { color: palette.inkPrimary }]}>My Products</Text>
          <Text style={[styles.subTitle, { color: palette.inkTertiary }]}>
            {products.length} listing{products.length === 1 ? '' : 's'}
          </Text>
        </View>
        <Button
          title="Add Product"
          size="sm"
          onPress={() => {
            setEditingProduct(null);
            setFormVisible(true);
          }}
          leftIcon={<Plus size={15} color={palette.white} />}
        />
      </View>

      <FlatList
        data={loading ? [] : products}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void fetchProducts(true)}
            tintColor={palette.brandLight}
          />
        }
        renderItem={({ item }) => {
          const thumb = getSafeImageUrl(item.images?.[0]);
          return (
            <View
              style={[
                styles.productCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <View style={styles.cardMain}>
                <View style={[styles.thumbBox, { backgroundColor: palette.surfaceRaised }]}>
                  {thumb ? (
                    <Image source={{ uri: thumb }} style={styles.thumbImg} contentFit="cover" />
                  ) : (
                    <Package size={22} color={palette.inkTertiary} />
                  )}
                </View>

                <View style={styles.infoCol}>
                  <Text
                    numberOfLines={2}
                    style={[styles.productTitle, { color: palette.inkPrimary }]}
                  >
                    {item.title}
                  </Text>
                  <Text style={[styles.priceText, { color: palette.inkPrimary }]}>
                    {formatBDT(item.price)}
                  </Text>
                  <View style={styles.badgesRow}>
                    <StockBadge stock={item.stock} showCount />
                    {item.isActive === false && (
                      <Badge
                        label="Hidden"
                        textColor={palette.inkTertiary}
                        bgColor={palette.surfaceRaised}
                        borderColor={palette.borderHairline}
                      />
                    )}
                  </View>
                </View>
              </View>

              <View style={[styles.cardActions, { borderTopColor: palette.borderHairline }]}>
                <Button
                  title="Restock"
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    setRestockProduct(item);
                    setRestockQty('');
                    setRestockErr('');
                  }}
                  leftIcon={<RefreshCw size={13} color={palette.inkPrimary} />}
                  style={styles.actionBtn}
                />
                <Button
                  title="Edit"
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    setEditingProduct(item);
                    setFormVisible(true);
                  }}
                  leftIcon={<Edit3 size={13} color={palette.inkPrimary} />}
                  style={styles.actionBtn}
                />
                {!item.hasSold && (
                  <Pressable
                    onPress={() => void handleDelete(item)}
                    style={[
                      styles.deleteBtn,
                      {
                        backgroundColor: palette.statusHoldSoft,
                        borderColor: palette.statusHold,
                      },
                    ]}
                  >
                    <Trash2 size={15} color={palette.statusHoldText} />
                  </Pressable>
                )}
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
              <Text style={[styles.emptyTitle, { color: palette.inkPrimary }]}>
                No products listed yet
              </Text>
              <Text style={[styles.emptySub, { color: palette.inkSecondary }]}>
                Create your first product with photos and stock to start receiving escrow
                orders.
              </Text>
              <Button
                title="Create Listing"
                onPress={() => {
                  setEditingProduct(null);
                  setFormVisible(true);
                }}
              />
            </View>
          )
        }
      />

      <ProductFormModal
        key={formVisible ? editingProduct?._id || 'new' : 'closed'}
        visible={formVisible}
        editingProduct={editingProduct}
        onSuccess={(saved) => {
          setFormVisible(false);
          setProducts((prev) => {
            const exists = prev.some((p) => p._id === saved._id);
            if (exists) return prev.map((p) => (p._id === saved._id ? saved : p));
            return [saved, ...prev];
          });
          toast.success(editingProduct ? 'Listing updated.' : 'Product published.');
        }}
        onClose={() => setFormVisible(false)}
      />

      {/* Restock Modal */}
      <Modal
        visible={restockProduct !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!restocking) setRestockProduct(null);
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
                Restock Inventory
              </Text>
              <Pressable
                onPress={() => {
                  if (!restocking) setRestockProduct(null);
                }}
                hitSlop={8}
              >
                <X size={18} color={palette.inkTertiary} />
              </Pressable>
            </View>

            <Text numberOfLines={1} style={[styles.modalSub, { color: palette.inkSecondary }]}>
              {restockProduct?.title} (Current: {restockProduct?.stock ?? 0})
            </Text>

            <TextInput
              value={restockQty}
              onChangeText={(txt) => {
                setRestockQty(txt.replace(/\D/g, ''));
                if (restockErr) setRestockErr('');
              }}
              placeholder="Quantity to add (e.g. 10)"
              placeholderTextColor={palette.inkTertiary}
              keyboardType="number-pad"
              style={[
                styles.qtyInput,
                {
                  backgroundColor: palette.surfaceSunken,
                  borderColor: restockErr ? palette.statusHoldText : palette.border,
                  color: palette.inkPrimary,
                },
              ]}
            />

            {restockErr ? (
              <Text style={[styles.modalErr, { color: palette.statusHoldText }]}>
                {restockErr}
              </Text>
            ) : null}

            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="secondary"
                disabled={restocking}
                onPress={() => setRestockProduct(null)}
                style={styles.actionBtn}
              />
              <Button
                title="Add Stock"
                loading={restocking}
                onPress={handleRestockConfirm}
                style={styles.actionBtn}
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  title: {
    fontFamily: FONTS.sansBold,
    fontSize: 19,
  },
  subTitle: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 12,
  },
  productCard: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 12,
    gap: 10,
  },
  cardMain: {
    flexDirection: 'row',
    gap: 12,
  },
  thumbBox: {
    width: 72,
    height: 72,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  infoCol: {
    flex: 1,
    gap: 5,
  },
  productTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14.5,
    lineHeight: 19,
  },
  priceText: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 15,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 10,
  },
  actionBtn: {
    flex: 1,
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBox: {
    paddingVertical: 56,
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
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 17,
  },
  modalSub: {
    fontFamily: FONTS.sans,
    fontSize: 13,
  },
  qtyInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    height: 46,
    fontFamily: FONTS.monoSemiBold,
    fontSize: 16,
  },
  modalErr: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
});
