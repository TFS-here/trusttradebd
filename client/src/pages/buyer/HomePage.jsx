import { useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { useProducts } from '../../hooks/useProduct';
import { useCart } from '../../context/CartContext';
import { useFeedback } from '../../context/FeedbackContext';
import ProductCard from '../../components/product/ProductCard';
import EscrowTracker from '../../components/product/EscrowTracker';
import Button from '../../components/ui/Button';
import { EscrowStatusBadge } from '../../components/ui/Badge';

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
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
  { value: 'popular', label: 'Most reviewed' },
];

const FilterSelect = ({ value, onChange, ariaLabel, options }) => (
  <div className="relative min-w-0 sm:min-w-[160px]">
    <select
      value={value}
      onChange={onChange}
      aria-label={ariaLabel}
      className="w-full appearance-none rounded-sm pl-3 pr-8 h-9 text-[13px] font-medium bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary focus:outline-none focus:border-brand-400 transition-colors duration-150 cursor-pointer truncate"
    >
      {options.map(({ value: optValue, label }) => (
        <option key={optValue || 'all'} value={optValue}>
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
);

const HERO_PREVIEW_HISTORY = [
  { to: 'PAID', timestamp: '2026-12-13T10:15:00+06:00' },
  { to: 'LOCKED', timestamp: '2026-12-13T10:16:00+06:00' },
  { to: 'SHIPPED', timestamp: '2026-12-14T14:30:00+06:00' },
  { to: 'DELIVERED', timestamp: '2026-12-15T11:45:00+06:00' },
  { to: 'RELEASED', timestamp: '2026-12-16T11:45:00+06:00' },
];

const HomePage = () => {
  const [searchInput, setInput] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('newest');
  const [inStockOnly, setInStock] = useState(false);

  const { addItem } = useCart();
  const { toast } = useFeedback();
  const { products, pagination, loading, error, setParams } = useProducts({ sort });

  const handleSearch = (e) => {
    e.preventDefault();
    setParams((p) => ({ ...p, search: searchInput, page: 1 }));
  };

  const handleCategory = (cat) => {
    setCategory(cat);
    setParams((p) => ({ ...p, category: cat, page: 1 }));
  };

  const handleSort = (s) => {
    setSort(s);
    setParams((p) => ({ ...p, sort: s, page: 1 }));
  };

  const handleAddToCart = (product) => {
    const { replaced } = addItem(product, 1);
    if (replaced) {
      toast.info(`Cart updated with "${product.title}" (single-seller escrow rule)`);
    } else {
      toast.success(`"${product.title}" added to cart`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-14 sm:pt-12 sm:pb-16">
      {/* ── Hero: Asymmetric split with live Escrow Tracker preview ── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center border-b border-border-hairline-light dark:border-border-hairline pb-10 sm:pb-12">
        <div className="lg:col-span-6 min-w-0 space-y-5">
          <div className="space-y-3">
            <h1 className="text-[28px]/[1.2] sm:text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
              Escrow-protected peer trading across Bangladesh
            </h1>
            <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary max-w-xl">
              Every taka stays locked in your TrustTrade vault until courier delivery is confirmed and your 24-hour inspection window passes.
            </p>
          </div>

          <form onSubmit={handleSearch} className="pt-1 flex items-center gap-2.5 max-w-xl">
            <div className="flex-1 min-w-0 relative">
              <Search
                aria-hidden="true"
                strokeWidth={1.5}
                className="w-4 h-4 text-ink-tertiary-light dark:text-ink-tertiary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Search products"
                aria-label="Search products"
                className="w-full h-10 rounded-sm pl-10 pr-3.5 text-[15px] bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400 transition-colors duration-150"
              />
            </div>
            <Button type="submit" variant="primary" className="h-10 px-4 sm:px-5 shrink-0">
              Search
            </Button>
          </form>
        </div>

        <div className="lg:col-span-6 min-w-0">
          <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-4 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3 flex-wrap border-b border-border-hairline-light dark:border-border-hairline pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="font-mono tabular-nums text-[13px] font-medium text-ink-primary-light dark:text-ink-primary">
                  #TT-849210
                </span>
                <EscrowStatusBadge status="RELEASED" />
              </div>
              <span className="font-mono tabular-nums text-[15px] font-semibold text-brand-light-500 dark:text-brand-400">
                ৳4,850
              </span>
            </div>

            <EscrowTracker
              status="RELEASED"
              numbered
              preview
              compact
              escrowHistory={HERO_PREVIEW_HISTORY}
            />

            <p className="text-[13px] text-ink-tertiary-light dark:text-ink-tertiary pt-0.5">
              Funds settled to seller wallet after delivery confirmation and inspection
            </p>
          </div>
        </div>
      </section>

      {/* ── Marketplace catalog ─────────────────────────────────── */}
      <section aria-labelledby="marketplace-heading" className="pt-8 sm:pt-10">
        <h2 id="marketplace-heading" className="sr-only">
          Marketplace products
        </h2>

        <div className="space-y-6 sm:space-y-7">
          {/* ── Level 0 Filter & Sort Toolbar ─────────────────────── */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-4 border-b border-border-hairline-light dark:border-border-hairline">
            <div className="flex items-center gap-5 flex-wrap">
              {pagination && (
                <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary">
                  <span className="font-mono tabular-nums font-medium text-ink-primary-light dark:text-ink-primary">
                    {pagination.total.toLocaleString('en-BD')}
                  </span>{' '}
                  products
                </p>
              )}
              <label className="flex items-center gap-2 text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => {
                    setInStock(e.target.checked);
                    setParams((p) => ({ ...p, inStock: e.target.checked ? 'true' : '', page: 1 }));
                  }}
                  className="w-4 h-4 rounded-sm border-border-light dark:border-border accent-brand-500"
                />
                <span>In stock only</span>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
              <FilterSelect
                value={category}
                onChange={(e) => handleCategory(e.target.value)}
                ariaLabel="Filter by category"
                options={CATEGORIES}
              />
              <FilterSelect
                value={sort}
                onChange={(e) => handleSort(e.target.value)}
                ariaLabel="Sort products"
                options={SORT_OPTIONS}
              />
            </div>
          </div>

          {/* ── Loading placeholders (calm, no shimmer/pulse) ─────── */}
          {loading && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
              {[...Array(8)].map((_, i) => (
                <div
                  key={i}
                  className="rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline aspect-[3/4]"
                />
              ))}
            </div>
          )}

          {/* ── Error ─────────────────────────────────────────────── */}
          {error && (
            <div className="py-14 text-center border border-border-hairline-light dark:border-border-hairline rounded-md bg-surface-light dark:bg-surface">
              <p className="text-[15px] text-ink-secondary-light dark:text-ink-secondary">{error}</p>
            </div>
          )}

          {/* ── Product Grid ──────────────────────────────────────── */}
          {!loading && products.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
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

          {/* ── Empty ─────────────────────────────────────────────── */}
          {!loading && !error && products.length === 0 && (
            <div className="py-16 text-center border border-border-hairline-light dark:border-border-hairline rounded-md bg-surface-light dark:bg-surface space-y-3">
              <div className="w-10 h-10 rounded-md border border-border-light dark:border-border mx-auto flex items-center justify-center">
                <Search
                  aria-hidden="true"
                  strokeWidth={1.5}
                  className="w-5 h-5 text-ink-tertiary-light dark:text-ink-tertiary"
                />
              </div>
              <div>
                <h3 className="text-[16px] font-semibold text-ink-primary-light dark:text-ink-primary">
                  No products match your filters
                </h3>
                <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary mt-1">
                  Try a different keyword or clear your active category filter
                </p>
              </div>
            </div>
          )}

          {/* ── Pagination ────────────────────────────────────────── */}
          {pagination && pagination.pages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-6 mt-2 border-t border-border-hairline-light dark:border-border-hairline">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setParams((p) => ({ ...p, page: Math.max(1, (p.page || 1) - 1) }))}
                disabled={!pagination.hasPrev}
              >
                Previous
              </Button>
              <span className="font-mono tabular-nums text-[13px] text-ink-secondary-light dark:text-ink-secondary px-2">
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
        </div>
      </section>
    </div>
  );
};

export default HomePage;
