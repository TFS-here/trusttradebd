import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Package, X } from 'lucide-react';
import { useMyProducts } from '../../hooks/useProduct';
import { useFeedback } from '../../context/FeedbackContext';
import StockBadge from '../../components/product/StockBadge';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';

const RestockModal = ({ product, onConfirm, onClose }) => {
  const [qty, setQty] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [loading, onClose]);

  const handle = async (e) => {
    e.preventDefault();
    const n = parseInt(qty, 10);
    if (!qty || Number.isNaN(n) || n < 1) {
      setError('Enter a valid quantity of at least 1');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await onConfirm(product._id, n);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Restock failed');
      setLoading(false);
    }
  };

  const parsedQty = parseInt(qty, 10);
  const validPreview = !Number.isNaN(parsedQty) && parsedQty > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="restock-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        onClick={() => {
          if (!loading) onClose();
        }}
        className="fixed inset-0 bg-canvas-light/70 dark:bg-canvas/70"
      />

      <motion.form
        onSubmit={handle}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 4 }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[420px] rounded-lg bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border shadow-overlay-light dark:shadow-overlay p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="restock-modal-title"
              className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary"
            >
              Restock product
            </h2>
            <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary truncate mt-0.5">
              {product.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close restock dialog"
            className="p-1 -mr-1 -mt-1 rounded-sm text-ink-tertiary-light dark:text-ink-tertiary hover:text-ink-primary-light dark:hover:text-ink-primary"
          >
            <X aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <StockBadge stock={product.stock} showCount />

        <div>
          <label
            htmlFor="restock-qty-input"
            className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
          >
            Units to add
          </label>
          <input
            id="restock-qty-input"
            type="number"
            min="1"
            autoFocus
            value={qty}
            onChange={(e) => {
              setQty(e.target.value);
              if (error) setError('');
            }}
            placeholder="50"
            className={`w-full rounded-sm px-3.5 py-3 font-mono tabular-nums text-[15px] bg-surface-light dark:bg-surface border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none ${
              error
                ? 'border-status-hold-light dark:border-status-hold'
                : 'border-border-light dark:border-border focus:border-brand-400'
            }`}
          />
          {error && (
            <p className="mt-1.5 text-[13px] text-status-hold-light dark:text-[#D17B84]">{error}</p>
          )}
          {validPreview && (
            <p className="mt-1.5 text-[13px] text-ink-secondary-light dark:text-ink-secondary">
              Updated stock:{' '}
              <span className="font-mono tabular-nums font-medium text-brand-light-500 dark:text-brand-400">
                {(product.stock + parsedQty).toLocaleString('en-BD')}
              </span>
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={loading}>
            Add stock
          </Button>
        </div>
      </motion.form>
    </div>
  );
};

const STATUS_FILTERS = [
  { label: 'All', value: '' },
  { label: 'Active', value: 'active' },
  { label: 'Out of stock', value: 'out_of_stock' },
  { label: 'Inactive', value: 'inactive' },
];

const SellerProducts = () => {
  const { products, pagination, loading, error, setParams, refetch, restock, toggleActive } =
    useMyProducts();
  const { toast } = useFeedback();
  const [activeFilter, setActiveFilter] = useState('');
  const [restockTarget, setRestockTarget] = useState(null);

  const handleFilterChange = (value) => {
    setActiveFilter(value);
    setParams({ status: value, page: 1 });
  };

  const handleToggle = async (product) => {
    try {
      await toggleActive(product._id, product.isActive);
      toast.success(product.isActive ? 'Listing deactivated' : 'Listing activated');
    } catch {
      toast.error('Could not update listing status');
    }
  };

  const handleRestock = async (productId, qty) => {
    await restock(productId, qty);
    toast.success(`Added ${qty} units to stock`);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
            Products
          </h1>
          {pagination && (
            <p className="font-mono tabular-nums text-[13px] text-ink-tertiary-light dark:text-ink-tertiary mt-1">
              {pagination.total.toLocaleString('en-BD')} listings
            </p>
          )}
        </div>

        <Button as={Link} to="/seller/products/new" variant="primary" size="sm">
          New product
        </Button>
      </div>

      {/* Plain underline filter tabs */}
      <div
        role="tablist"
        aria-label="Filter products by status"
        className="flex items-center gap-6 overflow-x-auto border-b border-border-hairline-light dark:border-border-hairline"
      >
        {STATUS_FILTERS.map(({ label, value }) => {
          const active = activeFilter === value;
          return (
            <button
              key={value || 'all'}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleFilterChange(value)}
              className={`relative shrink-0 py-3 text-[14px] font-medium transition-colors duration-150 ${
                active
                  ? 'text-ink-primary-light dark:text-ink-primary'
                  : 'text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary'
              }`}
            >
              <span>{label}</span>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand-light-500 dark:bg-brand-500"
                />
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="py-12 text-center space-y-3 border-y border-border-hairline-light dark:border-border-hairline">
          <p className="text-[14px] text-ink-secondary-light dark:text-ink-secondary">{error}</p>
          <Button variant="secondary" size="sm" onClick={refetch}>
            Retry
          </Button>
        </div>
      )}

      {loading && (
        <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="py-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-sm bg-border-hairline-light dark:bg-border-hairline shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-48 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
                <div className="h-3 w-24 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && !error && products.length === 0 && (
        <div className="py-16 text-center border border-border-hairline-light dark:border-border-hairline rounded-md bg-surface-light dark:bg-surface space-y-4">
          <div className="w-10 h-10 rounded-md border border-border-light dark:border-border mx-auto flex items-center justify-center">
            <Package
              aria-hidden="true"
              strokeWidth={1.5}
              className="w-5 h-5 text-ink-tertiary-light dark:text-ink-tertiary"
            />
          </div>
          <div>
            <h2 className="text-[16px] font-semibold text-ink-primary-light dark:text-ink-primary">
              No listings found
            </h2>
            <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary mt-1">
              Create your first listing to start receiving escrow orders
            </p>
          </div>
          <Button as={Link} to="/seller/products/new" variant="primary" size="sm">
            Create product
          </Button>
        </div>
      )}

      {/* Level 0 product management rows */}
      {!loading && products.length > 0 && (
        <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
          {products.map((product) => (
            <div
              key={product._id}
              className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 py-3.5 px-2 hover:bg-surface-light dark:hover:bg-surface transition-colors duration-150"
            >
              <div className="flex items-center gap-3.5 flex-1 min-w-0">
                <img
                  src={product.images?.[0] || '/placeholder-product.jpg'}
                  alt={product.title}
                  className="w-12 h-12 rounded-sm object-cover shrink-0 bg-canvas-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline"
                  onError={(e) => {
                    e.target.src = '/placeholder-product.jpg';
                  }}
                />
                <div className="flex-1 min-w-0">
                  <Link
                    to={`/products/${product._id}`}
                    className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary hover:text-brand-light-500 dark:hover:text-brand-400 truncate block transition-colors duration-150"
                  >
                    {product.title}
                  </Link>
                  <p className="font-mono tabular-nums text-[13px] text-ink-secondary-light dark:text-ink-secondary mt-0.5">
                    ৳{product.price.toLocaleString('en-BD')}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <span className="font-mono tabular-nums text-[13px] text-ink-secondary-light dark:text-ink-secondary">
                    {product.stock.toLocaleString('en-BD')} units
                  </span>
                  {product.isBanned ? (
                    <Badge variant="hold">Banned</Badge>
                  ) : !product.isActive ? (
                    <Badge variant="neutral">Inactive</Badge>
                  ) : (
                    <StockBadge stock={product.stock} />
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setRestockTarget(product)}>
                    Restock
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleToggle(product)}>
                    {product.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                  <Button as={Link} to={`/seller/products/${product._id}/edit`} variant="ghost" size="sm">
                    Edit
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {restockTarget && (
          <RestockModal
            product={restockTarget}
            onConfirm={handleRestock}
            onClose={() => setRestockTarget(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default SellerProducts;
