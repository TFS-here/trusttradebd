import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronDown, Clock, Search, ShieldCheck, Truck, Video } from 'lucide-react';
import { useProducts } from '../../hooks/useProduct';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useFeedback } from '../../context/FeedbackContext';
import { getOptimizedImageSrc } from '../../utils/safeUrl';
import ProductCard from '../../components/product/ProductCard';
import Button from '../../components/ui/Button';

const CATEGORIES = [
  { value: '', label: 'All' },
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
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
  { value: 'popular', label: 'Most reviewed' },
];

const TRUST_POINTS = [
  { icon: ShieldCheck, label: 'Funds held in escrow' },
  { icon: Clock, label: '24-hour inspection window' },
  { icon: Video, label: 'Video-backed disputes' },
  { icon: Truck, label: 'Tracked courier delivery' },
];

const HeroMosaic = ({ items, loading }) => {
  if (loading) {
    return (
      <div className="grid grid-cols-12 grid-rows-1 gap-3 h-[220px] sm:h-[260px] lg:h-[296px] overflow-hidden">
        <div className="col-span-7 h-full min-h-0 rounded-lg bg-[#ECEFED] dark:bg-surface-raised" />
        <div className="col-span-5 grid grid-rows-2 gap-3 h-full min-h-0">
          <div className="h-full min-h-0 rounded-lg bg-[#ECEFED] dark:bg-surface-raised" />
          <div className="h-full min-h-0 rounded-lg bg-[#ECEFED] dark:bg-surface-raised" />
        </div>
      </div>
    );
  }

  const featured = items.slice(0, 3);
  if (featured.length === 0) return null;

  const mainItem = featured[0];
  const sideItems = featured.slice(1, 3);

  return (
    <div className="grid grid-cols-12 grid-rows-1 gap-3 h-[220px] sm:h-[260px] lg:h-[296px] overflow-hidden">
      <Link
        to={`/products/${mainItem._id}`}
        className={`relative h-full min-h-0 min-w-0 rounded-lg overflow-hidden bg-[#ECEFED] dark:bg-surface-raised border border-black/[0.05] dark:border-white/[0.06] group ${
          sideItems.length > 0 ? 'col-span-7' : 'col-span-12'
        }`}
      >
        <img
          src={getOptimizedImageSrc(mainItem.images?.[0], '/placeholder-product.jpg', 700)}
          alt={mainItem.title}
          loading="eager"
          fetchpriority="high"
          className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-200 group-hover:opacity-95"
          onError={(e) => {
            e.target.src = '/placeholder-product.jpg';
          }}
        />
        <div className="relative z-10 h-full flex flex-col justify-end">
          <div className="bg-gradient-to-t from-black/70 via-black/30 to-transparent p-3 sm:p-4">
            <p className="text-[13px] sm:text-[14px] font-medium text-white line-clamp-1">
              {mainItem.title}
            </p>
            <p className="text-[12.5px] tabular-nums text-white/90 mt-0.5">
              ৳{Number(mainItem.price || 0).toLocaleString('en-BD')}
            </p>
          </div>
        </div>
      </Link>

      {sideItems.length > 0 && (
        <div
          className={`col-span-5 grid gap-3 h-full min-h-0 min-w-0 ${
            sideItems.length === 2 ? 'grid-rows-2' : 'grid-rows-1'
          }`}
        >
          {sideItems.map((item) => (
            <Link
              key={item._id}
              to={`/products/${item._id}`}
              className="relative h-full min-h-0 min-w-0 rounded-lg overflow-hidden bg-[#ECEFED] dark:bg-surface-raised border border-black/[0.05] dark:border-white/[0.06] group"
            >
              <img
                src={getOptimizedImageSrc(item.images?.[0], '/placeholder-product.jpg', 500)}
                alt={item.title}
                loading="eager"
                className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-200 group-hover:opacity-95"
                onError={(e) => {
                  e.target.src = '/placeholder-product.jpg';
                }}
              />
              <div className="relative z-10 h-full flex flex-col justify-end">
                <div className="bg-gradient-to-t from-black/65 via-black/20 to-transparent px-3 py-2">
                  <p className="text-[12px] font-medium text-white line-clamp-1">
                    {item.title}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

const HomePage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const initialCategory = searchParams.get('category') || '';
  const initialSort = searchParams.get('sort') || 'newest';

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [category, setCategory] = useState(initialCategory);
  const [sort, setSort] = useState(initialSort);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  const { user } = useAuth();
  const { addItem } = useCart();
  const { toast } = useFeedback();

  const { products, pagination, loading, error, setParams } = useProducts({
    search: initialSearch,
    category: initialCategory,
    sort: initialSort,
  });

  const { products: topRatedProducts } = useProducts({ sort: 'rating', limit: 8 });

  // Sync filters when user navigates via Navbar search or Footer links
  useEffect(() => {
    const urlSearch = searchParams.get('search') || '';
    const urlCategory = searchParams.get('category') || '';
    const urlSort = searchParams.get('sort') || 'newest';

    setSearchInput(urlSearch);
    setCategory(urlCategory);
    setSort(urlSort);
    setParams((prev) => {
      if (
        (prev.search || '') === urlSearch &&
        (prev.category || '') === urlCategory &&
        (prev.sort || 'newest') === urlSort
      ) {
        return prev;
      }
      return {
        ...prev,
        search: urlSearch,
        category: urlCategory,
        sort: urlSort,
        page: 1,
      };
    });
  }, [searchParams, setParams]);

  const hasActiveFilters = Boolean(
    searchParams.get('search') || category || inStockOnly || minPrice || maxPrice || sort !== 'newest'
  );

  const mosaicItems = useMemo(
    () => products.filter((p) => p?.images?.[0]).slice(0, 3),
    [products]
  );

  const topRatedRowItems = useMemo(() => {
    const mosaicIds = new Set(mosaicItems.map((m) => m._id));
    return topRatedProducts.filter((p) => !mosaicIds.has(p._id)).slice(0, 4);
  }, [topRatedProducts, mosaicItems]);

  const updateUrlParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  };

  const handleMobileSearch = (e) => {
    e.preventDefault();
    updateUrlParam('search', searchInput.trim());
    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCategory = (cat) => {
    setCategory(cat);
    updateUrlParam('category', cat);
  };

  const handleSort = (s) => {
    setSort(s);
    updateUrlParam('sort', s === 'newest' ? '' : s);
  };

  const handlePriceApply = (e) => {
    e.preventDefault();
    setParams((p) => ({
      ...p,
      minPrice: minPrice.trim() || '',
      maxPrice: maxPrice.trim() || '',
      page: 1,
    }));
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setCategory('');
    setSort('newest');
    setInStockOnly(false);
    setMinPrice('');
    setMaxPrice('');
    setSearchParams({}, { replace: true });
    setParams({ page: 1, limit: 20, sort: 'newest' });
  };

  const handleAddToCart = (product) => {
    const { replaced } = addItem(product, 1);
    if (replaced) {
      toast.info(`Cart updated with "${product.title}" (single-seller escrow rule)`);
    } else {
      toast.success(`"${product.title}" added to cart`);
    }
  };

  const showTopRatedRow =
    !hasActiveFilters &&
    !loading &&
    topRatedRowItems.length >= 4 &&
    (pagination?.page || 1) === 1;

  const isBuyer = user?.role === 'buyer';
  const isSeller = user?.role === 'seller';
  const isAdmin = user?.role === 'admin';

  const heroSecondaryLink = isBuyer
    ? { to: '/orders', label: 'My orders' }
    : isSeller
      ? { to: '/seller/products/new', label: 'List a product' }
      : isAdmin
        ? { to: '/admin/dashboard', label: 'Admin dashboard' }
        : { to: '/register', label: 'Start selling' };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-16 sm:pt-8 sm:pb-20 space-y-10 sm:space-y-12">
      {/* ── Compact Editorial Hero ──────────────────────────────── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-6 space-y-5 min-w-0">
          <div className="space-y-3">
            <h1 className="text-[30px]/[1.15] sm:text-[40px]/[1.12] font-semibold tracking-[-0.02em] text-ink-primary-light dark:text-ink-primary">
              Buy and sell safely across Bangladesh
            </h1>
            <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary max-w-lg">
              Payments stay held in escrow until courier delivery is confirmed and your 24-hour inspection window ends.
            </p>
          </div>

          {/* Mobile search bar (desktop search lives in Navbar) */}
          <form onSubmit={handleMobileSearch} className="md:hidden flex items-center gap-2">
            <div className="flex-1 min-w-0 relative">
              <Search
                aria-hidden="true"
                strokeWidth={1.5}
                className="w-4 h-4 text-ink-tertiary-light dark:text-ink-tertiary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search products"
                aria-label="Search products"
                className="w-full h-10 rounded-md pl-9 pr-3 text-[14px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-light-500 dark:focus:border-brand-400"
              />
            </div>
            <Button type="submit" variant="primary" className="h-10 px-4 shrink-0">
              Search
            </Button>
          </form>

          <div className="flex items-center gap-5 flex-wrap pt-1">
            <Button
              type="button"
              variant="primary"
              onClick={() => document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })}
            >
              Browse listings
            </Button>
            <Link
              to={heroSecondaryLink.to}
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150"
            >
              <span>{heroSecondaryLink.label}</span>
              <ArrowRight aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6 min-w-0">
          <HeroMosaic items={mosaicItems} loading={loading && mosaicItems.length === 0} />
        </div>
      </section>

      {/* ── Thin Trust Rule (single flat row, no boxes) ─────────── */}
      <section
        aria-label="Buyer protection guarantees"
        className="border-y border-border-hairline-light dark:border-border-hairline py-4"
      >
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3">
          {TRUST_POINTS.map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="flex items-center gap-2.5 text-[13px] text-ink-secondary-light dark:text-ink-secondary"
            >
              <Icon
                aria-hidden="true"
                strokeWidth={1.5}
                className="w-4 h-4 text-ink-tertiary-light dark:text-ink-tertiary shrink-0"
              />
              <span>{label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── Top Rated Spotlight Row ─────────────────────────────── */}
      {showTopRatedRow && (
        <section aria-labelledby="top-rated-heading" className="space-y-5">
          <div className="flex items-baseline justify-between gap-4">
            <h2
              id="top-rated-heading"
              className="text-[20px]/[1.3] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary"
            >
              Top rated
            </h2>
            <button
              type="button"
              onClick={() => {
                handleSort('rating');
                document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150"
            >
              View all
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6">
            {topRatedRowItems.map((p) => (
              <ProductCard key={`top-${p._id}`} product={p} onAddToCart={handleAddToCart} />
            ))}
          </div>
        </section>
      )}

      {/* ── Marketplace Catalog ─────────────────────────────────── */}
      <section id="catalog" aria-labelledby="catalog-heading" className="scroll-mt-20 space-y-6">
        <div className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2
              id="catalog-heading"
              className="text-[20px]/[1.3] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary"
            >
              {searchParams.get('search')
                ? `Results for "${searchParams.get('search')}"`
                : category
                  ? CATEGORIES.find((c) => c.value === category)?.label || 'All listings'
                  : 'All listings'}
            </h2>
            {pagination && (
              <span className="text-[13px] tabular-nums text-ink-tertiary-light dark:text-ink-tertiary shrink-0">
                {pagination.total.toLocaleString('en-BD')} items
              </span>
            )}
          </div>

          {/* Underline Category Tab Strip (no pill clutter) */}
          <div className="overflow-x-auto no-scrollbar border-b border-border-hairline-light dark:border-border-hairline">
            <div className="flex items-center gap-6 min-w-max">
              {CATEGORIES.map((cat) => {
                const active = category === cat.value;
                return (
                  <button
                    key={cat.value || 'all'}
                    type="button"
                    onClick={() => handleCategory(cat.value)}
                    className={`pb-3 text-[13.5px] whitespace-nowrap border-b-2 transition-colors duration-150 ${
                      active
                        ? 'border-brand-light-500 dark:border-brand-400 text-ink-primary-light dark:text-ink-primary font-medium'
                        : 'border-transparent text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Utility Row: In stock + Price range + Sort */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-5 flex-wrap">
              <label className="inline-flex items-center gap-2 text-[13px] text-ink-secondary-light dark:text-ink-secondary cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => {
                    setInStockOnly(e.target.checked);
                    setParams((p) => ({ ...p, inStock: e.target.checked ? 'true' : '', page: 1 }));
                  }}
                  className="w-4 h-4 rounded-sm border-border-light dark:border-border accent-brand-500"
                />
                <span>In stock only</span>
              </label>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="text-[13px] font-medium text-brand-light-500 dark:text-brand-400 hover:underline underline-offset-2"
                >
                  Clear filters
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <form onSubmit={handlePriceApply} className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="0"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="Min ৳"
                  aria-label="Minimum price"
                  className="w-20 h-9 rounded-md px-2.5 text-[13px] tabular-nums bg-surface-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-light-500 dark:focus:border-brand-400"
                />
                <span className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">–</span>
                <input
                  type="number"
                  min="0"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Max ৳"
                  aria-label="Maximum price"
                  className="w-20 h-9 rounded-md px-2.5 text-[13px] tabular-nums bg-surface-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-light-500 dark:focus:border-brand-400"
                />
                <Button type="submit" variant="secondary" size="sm" className="h-9 px-3">
                  Apply
                </Button>
              </form>

              <div className="relative min-w-[152px]">
                <select
                  value={sort}
                  onChange={(e) => handleSort(e.target.value)}
                  aria-label="Sort products"
                  className="w-full appearance-none rounded-md pl-3 pr-8 h-9 text-[13px] font-medium bg-surface-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline text-ink-primary-light dark:text-ink-primary focus:outline-none focus:border-brand-light-500 dark:focus:border-brand-400 transition-colors duration-150 cursor-pointer"
                >
                  {SORT_OPTIONS.map(({ value: optValue, label }) => (
                    <option key={optValue} value={optValue}>
                      {label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  strokeWidth={1.5}
                  className="w-4 h-4 text-ink-tertiary-light dark:text-ink-tertiary absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Loading placeholders */}
        {loading && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="space-y-3">
                <div className="aspect-square rounded-lg bg-[#ECEFED] dark:bg-surface-raised" />
                <div className="h-4 w-3/4 rounded-sm bg-[#ECEFED] dark:bg-surface-raised" />
                <div className="h-3.5 w-1/2 rounded-sm bg-[#ECEFED] dark:bg-surface-raised" />
              </div>
            ))}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="py-14 text-center border border-border-hairline-light dark:border-border-hairline rounded-lg bg-surface-light dark:bg-surface">
            <p className="text-[14px] text-ink-secondary-light dark:text-ink-secondary">{error}</p>
          </div>
        )}

        {/* Product Grid */}
        {!loading && products.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10">
            {products.map((p, index) => (
              <ProductCard
                key={p._id}
                product={p}
                onAddToCart={handleAddToCart}
                isLcpPriority={index === 0}
              />
            ))}
          </div>
        )}

        {/* Empty */}
        {!loading && !error && products.length === 0 && (
          <div className="py-16 text-center border border-border-hairline-light dark:border-border-hairline rounded-lg bg-surface-light dark:bg-surface space-y-3">
            <div className="w-10 h-10 rounded-md border border-border-light dark:border-border mx-auto flex items-center justify-center">
              <Search
                aria-hidden="true"
                strokeWidth={1.5}
                className="w-5 h-5 text-ink-tertiary-light dark:text-ink-tertiary"
              />
            </div>
            <div>
              <h3 className="text-[16px] font-medium text-ink-primary-light dark:text-ink-primary">
                No products match your filters
              </h3>
              <p className="text-[13.5px] text-ink-secondary-light dark:text-ink-secondary mt-1">
                Try a different keyword or clear your active filters
              </p>
            </div>
            {hasActiveFilters && (
              <div className="pt-1">
                <Button variant="secondary" size="sm" onClick={handleClearFilters}>
                  Clear filters
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Pagination */}
        {pagination && pagination.pages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-6 border-t border-border-hairline-light dark:border-border-hairline">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setParams((p) => ({ ...p, page: Math.max(1, (p.page || 1) - 1) }))}
              disabled={!pagination.hasPrev}
            >
              Previous
            </Button>
            <span className="text-[13px] tabular-nums text-ink-secondary-light dark:text-ink-secondary px-2">
              Page {pagination.page} of {pagination.pages}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setParams((p) => ({ ...p, page: Math.min(pagination.pages, (p.page || 1) + 1) }))
              }
              disabled={!pagination.hasNext}
            >
              Next
            </Button>
          </div>
        )}
      </section>

      {/* ── Role-aware Bottom Band ──────────────────────────────── */}
      {!isAdmin && (
        <section className="rounded-lg bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline px-6 py-8 sm:px-10 sm:py-9 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          {isBuyer ? (
            <>
              <div className="space-y-1.5 max-w-lg">
                <h2 className="text-[18px] sm:text-[20px] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
                  Protected on every order
                </h2>
                <p className="text-[14px]/[1.55] text-ink-secondary-light dark:text-ink-secondary">
                  Track courier delivery, confirm items within 24 hours, or open a video-backed dispute right from your orders page.
                </p>
              </div>
              <Button as={Link} to="/orders" variant="primary" className="shrink-0">
                View my orders
              </Button>
            </>
          ) : isSeller ? (
            <>
              <div className="space-y-1.5 max-w-lg">
                <h2 className="text-[18px] sm:text-[20px] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
                  Ready to add another listing?
                </h2>
                <p className="text-[14px]/[1.55] text-ink-secondary-light dark:text-ink-secondary">
                  Publish a new product and receive automatic wallet payouts once your buyer confirms delivery.
                </p>
              </div>
              <Button as={Link} to="/seller/products/new" variant="primary" className="shrink-0">
                List a product
              </Button>
            </>
          ) : (
            <>
              <div className="space-y-1.5 max-w-lg">
                <h2 className="text-[18px] sm:text-[20px] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
                  Have something to sell?
                </h2>
                <p className="text-[14px]/[1.55] text-ink-secondary-light dark:text-ink-secondary">
                  List products in minutes and receive automatic payouts to your wallet after delivery confirmation.
                </p>
              </div>
              <Button as={Link} to="/register" variant="primary" className="shrink-0">
                Open a seller account
              </Button>
            </>
          )}
        </section>
      )}
    </div>
  );
};

export default HomePage;
