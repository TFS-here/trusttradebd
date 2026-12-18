import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Check,
  ChevronDown,
  Moon,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react-native';
import { productApi, type ApiAxiosError } from '@/api';
import { LogoIcon } from '@/components/brand/LogoIcon';
import { ProductCard } from '@/components/product/ProductCard';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useFeedback } from '@/context/FeedbackContext';
import { useTheme } from '@/context/ThemeContext';
import { FONTS, RADII } from '@/theme/tokens';
import type { Product } from '@/types/models';
import { readSwrCache, writeSwrCache } from '@/utils/cacheStorage';

const DEFAULT_CATALOG_CACHE_KEY = 'tt_cache_catalog_default';

interface CachedCatalogPayload {
  products: Product[];
  totalPages: number;
  totalCount: number;
}

const CATEGORIES = [
  { value: '', label: 'All categories' },
  { value: 'electronics', label: 'Electronics' },
  { value: 'clothing', label: 'Clothing' },
  { value: 'books', label: 'Books' },
  { value: 'home', label: 'Home' },
  { value: 'sports', label: 'Sports' },
  { value: 'beauty', label: 'Beauty' },
  { value: 'food', label: 'Food' },
  { value: 'toys', label: 'Toys' },
  { value: 'automotive', label: 'Automotive' },
  { value: 'other', label: 'Other' },
] as const;

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
  { value: 'popular', label: 'Most reviewed' },
] as const;

type PickerType = 'category' | 'sort' | null;

export default function BuyerBrowseScreen() {
  const { palette, isDark, toggleTheme } = useTheme();
  const { user } = useAuth();
  const { totalItems, addItem } = useCart();
  const { toast } = useFeedback();
  const router = useRouter();

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('newest');
  const [inStockOnly, setInStockOnly] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activePicker, setActivePicker] = useState<PickerType>(null);

  const fetchCatalog = useCallback(
    async (targetPage: number, mode: 'initial' | 'refresh' | 'more') => {
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      if (mode === 'more') setLoadingMore(true);

      try {
        const { data } = await productApi.getAll({
          page: targetPage,
          limit: 12,
          category: category || undefined,
          search: appliedSearch || undefined,
          sort,
          inStock: inStockOnly ? 'true' : undefined,
        });

        const nextList = data.data.products || [];
        const pagination = data.data.pagination;

        setProducts((prev) => (targetPage === 1 ? nextList : [...prev, ...nextList]));
        setPage(targetPage);
        setTotalPages(pagination?.pages || 1);
        setTotalCount(pagination?.total ?? nextList.length);
        setErrorMsg('');
      } catch (err) {
        const apiErr = err as ApiAxiosError;
        setErrorMsg(apiErr.friendlyMessage || 'Could not load products.');
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [appliedSearch, category, inStockOnly, sort]
  );

  useEffect(() => {
    let active = true;
    const isDefaultQuery =
      !appliedSearch && !category && !inStockOnly && sort === 'newest';

    (async () => {
      let hydratedFromCache = false;
      if (isDefaultQuery) {
        const cached = await readSwrCache<CachedCatalogPayload>(DEFAULT_CATALOG_CACHE_KEY);
        if (active && cached && Array.isArray(cached.products) && cached.products.length > 0) {
          hydratedFromCache = true;
          setProducts(cached.products);
          setPage(1);
          setTotalPages(cached.totalPages || 1);
          setTotalCount(cached.totalCount ?? cached.products.length);
          setErrorMsg('');
          setLoading(false);
        }
      }

      try {
        const { data } = await productApi.getAll({
          page: 1,
          limit: 12,
          category: category || undefined,
          search: appliedSearch || undefined,
          sort,
          inStock: inStockOnly ? 'true' : undefined,
        });

        if (!active) return;
        const nextList = data.data.products || [];
        const pagination = data.data.pagination;
        const nextPages = pagination?.pages || 1;
        const nextTotal = pagination?.total ?? nextList.length;

        setProducts(nextList);
        setPage(1);
        setTotalPages(nextPages);
        setTotalCount(nextTotal);
        setErrorMsg('');

        if (isDefaultQuery) {
          void writeSwrCache<CachedCatalogPayload>(DEFAULT_CATALOG_CACHE_KEY, {
            products: nextList,
            totalPages: nextPages,
            totalCount: nextTotal,
          });
        }
      } catch (err) {
        if (!active) return;
        if (!hydratedFromCache) {
          const apiErr = err as ApiAxiosError;
          setErrorMsg(apiErr.friendlyMessage || 'Could not load products.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [appliedSearch, category, inStockOnly, sort]);

  const handleSearchSubmit = () => {
    const next = searchInput.trim();
    if (next !== appliedSearch) setLoading(true);
    setAppliedSearch(next);
  };

  const handleResetFilters = () => {
    setLoading(true);
    setSearchInput('');
    setAppliedSearch('');
    setCategory('');
    setSort('newest');
    setInStockOnly(false);
  };

  const handleAddToCart = (product: Product) => {
    if (!user) {
      toast.info('Sign in to add items to cart');
      router.push('/(auth)/login');
      return;
    }
    if (user.role !== 'buyer') {
      toast.error('Only buyer accounts can purchase items.');
      return;
    }
    const { replaced } = addItem(product, 1);
    if (replaced) {
      toast.info(`Cart updated with "${product.title}" (single-seller escrow rule)`);
    } else {
      toast.success(`"${product.title}" added to cart`);
    }
  };

  const selectedCategoryLabel =
    CATEGORIES.find((c) => c.value === category)?.label || 'All categories';
  const selectedSortLabel =
    SORT_OPTIONS.find((s) => s.value === sort)?.label || 'Newest first';

  const hasActiveFilters = Boolean(appliedSearch || category || inStockOnly || sort !== 'newest');

  const renderHeader = () => (
    <View style={styles.listHeader}>
      {/* Search Bar */}
      <View
        style={[
          styles.searchBar,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <Search size={17} color={palette.inkTertiary} />
        <TextInput
          value={searchInput}
          onChangeText={setSearchInput}
          onSubmitEditing={handleSearchSubmit}
          returnKeyType="search"
          placeholder="Search electronics, books, fashion..."
          placeholderTextColor={palette.inkTertiary}
          style={[styles.searchInput, { color: palette.inkPrimary }]}
        />
        {searchInput ? (
          <Pressable
            onPress={() => {
              if (appliedSearch) setLoading(true);
              setSearchInput('');
              setAppliedSearch('');
            }}
            hitSlop={8}
          >
            <X size={16} color={palette.inkTertiary} />
          </Pressable>
        ) : null}
        <Pressable
          onPress={handleSearchSubmit}
          style={[styles.searchSubmitBtn, { backgroundColor: palette.brand }]}
        >
          <Text style={[styles.searchSubmitText, { color: palette.white }]}>Go</Text>
        </Pressable>
      </View>

      {/* Dropdown Filters Row (Category + Sort + In Stock) */}
      <View style={styles.filtersRow}>
        <Pressable
          onPress={() => setActivePicker('category')}
          style={[
            styles.dropdownBtn,
            {
              backgroundColor: palette.surface,
              borderColor: category ? palette.brand : palette.border,
            },
          ]}
        >
          <Text
            numberOfLines={1}
            style={[
              styles.dropdownText,
              { color: category ? palette.brandLight : palette.inkPrimary },
            ]}
          >
            {selectedCategoryLabel}
          </Text>
          <ChevronDown size={15} color={palette.inkTertiary} />
        </Pressable>

        <Pressable
          onPress={() => setActivePicker('sort')}
          style={[
            styles.dropdownBtn,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <SlidersHorizontal size={13} color={palette.inkTertiary} />
          <Text
            numberOfLines={1}
            style={[styles.dropdownText, { color: palette.inkPrimary }]}
          >
            {selectedSortLabel}
          </Text>
          <ChevronDown size={15} color={palette.inkTertiary} />
        </Pressable>

        <Pressable
          onPress={() => {
            setLoading(true);
            setInStockOnly((prev) => !prev);
          }}
          style={[
            styles.stockChip,
            {
              backgroundColor: inStockOnly ? palette.brandSoft : palette.surface,
              borderColor: inStockOnly ? palette.brand : palette.border,
            },
          ]}
        >
          <Text
            style={[
              styles.stockChipText,
              { color: inStockOnly ? palette.brandLight : palette.inkSecondary },
            ]}
          >
            In Stock
          </Text>
        </Pressable>
      </View>

      {/* Results summary */}
      <View style={styles.summaryRow}>
        <Text style={[styles.resultCount, { color: palette.inkTertiary }]}>
          {loading
            ? 'Loading marketplace...'
            : `${totalCount} item${totalCount === 1 ? '' : 's'} protected by escrow`}
        </Text>
        {hasActiveFilters ? (
          <Pressable onPress={handleResetFilters}>
            <Text style={[styles.resetText, { color: palette.brandLight }]}>Reset</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: palette.canvas }]}
    >
      {/* Top Navbar */}
      <View
        style={[
          styles.navbar,
          {
            backgroundColor: palette.surface,
            borderBottomColor: palette.borderHairline,
          },
        ]}
      >
        <View style={styles.brandLeft}>
          <LogoIcon size="sm" />
          <Text style={[styles.brandText, { color: palette.inkPrimary }]}>
            TrustTrade <Text style={{ color: palette.seal }}>BD</Text>
          </Text>
        </View>

        <View style={styles.navRight}>
          <Pressable
            onPress={toggleTheme}
            style={[
              styles.navIconBtn,
              { backgroundColor: palette.surfaceRaised, borderColor: palette.borderHairline },
            ]}
          >
            {isDark ? (
              <Sun size={17} color={palette.seal} />
            ) : (
              <Moon size={17} color={palette.inkSecondary} />
            )}
          </Pressable>

          <Pressable
            onPress={() => router.push('/cart')}
            style={[
              styles.navIconBtn,
              { backgroundColor: palette.surfaceRaised, borderColor: palette.borderHairline },
            ]}
          >
            <ShoppingCart size={17} color={palette.inkPrimary} />
            {totalItems > 0 && (
              <View style={[styles.cartDot, { backgroundColor: palette.seal }]}>
                <Text style={styles.cartDotText}>{totalItems > 9 ? '9+' : totalItems}</Text>
              </View>
            )}
          </Pressable>

          {!user && (
            <Pressable
              onPress={() => router.push('/(auth)/login')}
              style={[styles.signInPill, { backgroundColor: palette.brand }]}
            >
              <Text style={[styles.signInText, { color: palette.white }]}>Sign In</Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Catalog Grid */}
      <FlatList
        data={loading ? [] : products}
        keyExtractor={(item) => item._id}
        numColumns={2}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.gridContent}
        ListHeaderComponent={renderHeader}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchCatalog(1, 'refresh')}
            tintColor={palette.brandLight}
          />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (!loading && !loadingMore && page < totalPages) {
            fetchCatalog(page + 1, 'more');
          }
        }}
        renderItem={({ item }) => (
          <ProductCard
            product={item}
            onPress={() =>
              router.push({ pathname: '/product/[id]', params: { id: item._id } })
            }
            onAddToCart={handleAddToCart}
          />
        )}
        ListEmptyComponent={
          loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={palette.brandLight} />
            </View>
          ) : errorMsg ? (
            <View
              style={[
                styles.stateCard,
                { backgroundColor: palette.surface, borderColor: palette.borderHairline },
              ]}
            >
              <Text style={[styles.stateTitle, { color: palette.inkPrimary }]}>
                Could not load catalog
              </Text>
              <Text style={[styles.stateSub, { color: palette.inkSecondary }]}>
                {errorMsg}
              </Text>
              <Button
                title="Try Again"
                size="sm"
                onPress={() => fetchCatalog(1, 'initial')}
              />
            </View>
          ) : (
            <View
              style={[
                styles.stateCard,
                { backgroundColor: palette.surface, borderColor: palette.borderHairline },
              ]}
            >
              <Text style={[styles.stateTitle, { color: palette.inkPrimary }]}>
                No products match your filters
              </Text>
              <Text style={[styles.stateSub, { color: palette.inkSecondary }]}>
                Try clearing your search or choosing another category.
              </Text>
              <Button
                title="Reset Filters"
                variant="secondary"
                size="sm"
                onPress={handleResetFilters}
              />
            </View>
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footerLoader}>
              <ActivityIndicator size="small" color={palette.brandLight} />
            </View>
          ) : undefined
        }
      />

      {/* Category / Sort Modal Picker */}
      <Modal
        visible={activePicker !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setActivePicker(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setActivePicker(null)}
        >
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: palette.inkPrimary }]}>
              {activePicker === 'category' ? 'Select Category' : 'Sort Products'}
            </Text>

            {(activePicker === 'category' ? CATEGORIES : SORT_OPTIONS).map((opt) => {
              const selected =
                activePicker === 'category' ? category === opt.value : sort === opt.value;

              return (
                <Pressable
                  key={opt.value || 'all'}
                  onPress={() => {
                    setLoading(true);
                    if (activePicker === 'category') setCategory(opt.value);
                    else setSort(opt.value);
                    setActivePicker(null);
                  }}
                  style={[
                    styles.modalOption,
                    {
                      borderBottomColor: palette.borderHairline,
                      backgroundColor: selected ? palette.brandSoft : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.modalOptionText,
                      { color: selected ? palette.brandLight : palette.inkPrimary },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {selected ? <Check size={16} color={palette.brandLight} /> : null}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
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
    gap: 8,
  },
  brandText: {
    fontFamily: FONTS.sansBold,
    fontSize: 17,
    letterSpacing: -0.3,
  },
  navRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navIconBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartDot: {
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
  cartDotText: {
    fontFamily: FONTS.monoSemiBold,
    fontSize: 10,
    color: '#0D110F',
  },
  signInPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.md,
  },
  signInText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12.5,
  },
  gridContent: {
    padding: 14,
    paddingBottom: 28,
    gap: 12,
  },
  gridRow: {
    gap: 12,
    marginBottom: 12,
  },
  listHeader: {
    gap: 10,
    marginBottom: 6,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingLeft: 12,
    paddingRight: 6,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.sans,
    fontSize: 14,
    paddingVertical: 6,
  },
  searchSubmitBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.sm,
  },
  searchSubmitText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12.5,
  },
  filtersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dropdownBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 5,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    height: 36,
  },
  dropdownText: {
    flex: 1,
    fontFamily: FONTS.sansMedium,
    fontSize: 12.5,
  },
  stockChip: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    height: 36,
    justifyContent: 'center',
  },
  stockChipText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12.5,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  resultCount: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
  },
  resetText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12.5,
  },
  centerBox: {
    paddingVertical: 56,
    alignItems: 'center',
  },
  stateCard: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  stateTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 16,
  },
  stateSub: {
    fontFamily: FONTS.sans,
    fontSize: 13.5,
    textAlign: 'center',
    marginBottom: 4,
  },
  footerLoader: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: RADII.lg,
    borderTopRightRadius: RADII.lg,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 16,
    maxHeight: '72%',
  },
  modalTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 16,
    marginBottom: 10,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderRadius: RADII.sm,
  },
  modalOptionText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 14,
  },
});
