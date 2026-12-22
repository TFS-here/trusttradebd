import { Link, useNavigate } from 'react-router-dom';
import { Plus, Star } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import { getOptimizedImageSrc } from '../../utils/safeUrl';
import StockBadge from './StockBadge';

const ProductCard = ({ product, onAddToCart, showSeller = true, isLcpPriority = false }) => {
  const { _id, title, price, images, rating, reviewCount, stock, isActive, seller } = product;
  const isOutOfStock = stock === 0 || !isActive;
  const isLowStock = !isOutOfStock && stock > 0 && stock <= 5;
  const primaryImage = getOptimizedImageSrc(images?.[0], '/placeholder-product.jpg', 500);
  const sellerName = seller?.sellerProfile?.shopName || seller?.name || '';

  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useFeedback();

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;
    if (!user) {
      toast.info('Sign in to add items to cart');
      navigate('/login');
      return;
    }
    if (user.role === 'admin' || user.role === 'seller') {
      toast.error('Sellers and admins cannot buy products');
      return;
    }
    if (onAddToCart) onAddToCart(product);
  };

  return (
    <article className={`group flex flex-col min-w-0 ${isOutOfStock ? 'opacity-65' : ''}`}>
      {/* Borderless gallery image */}
      <Link
        to={`/products/${_id}`}
        className="relative block aspect-square rounded-lg bg-[#ECEFED] dark:bg-surface-raised border border-black/[0.04] dark:border-white/[0.05] overflow-hidden"
      >
        <img
          src={primaryImage}
          alt={title}
          loading={isLcpPriority ? 'eager' : 'lazy'}
          fetchpriority={isLcpPriority ? 'high' : 'auto'}
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-200 group-hover:opacity-90"
          onError={(e) => {
            e.target.src = '/placeholder-product.jpg';
          }}
        />

        {(isOutOfStock || isLowStock) && (
          <div className="absolute top-2.5 left-2.5 bg-surface-light/95 dark:bg-surface/95 rounded-sm">
            <StockBadge stock={stock} />
          </div>
        )}
      </Link>

      {/* Open-canvas details (no heavy box or double button clutter) */}
      <div className="pt-3 flex flex-col flex-1 gap-1 min-w-0">
        <Link to={`/products/${_id}`} className="min-w-0">
          <h3 className="text-[14px] sm:text-[15px]/[1.35] font-medium text-ink-primary-light dark:text-ink-primary line-clamp-1 group-hover:underline underline-offset-2 decoration-border-light dark:decoration-border">
            {title}
          </h3>
        </Link>

        {(showSeller && sellerName) || reviewCount > 0 ? (
          <div className="flex items-center gap-1.5 text-[12.5px] text-ink-tertiary-light dark:text-ink-tertiary min-w-0">
            {showSeller && sellerName && <span className="truncate">{sellerName}</span>}
            {showSeller && sellerName && reviewCount > 0 && <span aria-hidden="true">·</span>}
            {reviewCount > 0 && (
              <span className="inline-flex items-center gap-1 shrink-0 tabular-nums">
                <Star
                  aria-hidden="true"
                  strokeWidth={1.5}
                  className="w-3.5 h-3.5 text-seal-light dark:text-seal fill-current"
                />
                <span>{Number(rating || 0).toFixed(1)}</span>
                <span>({reviewCount})</span>
              </span>
            )}
          </div>
        ) : null}

        <div className="mt-auto pt-1.5 flex items-center justify-between gap-2">
          <span className="text-[15px] sm:text-[16px] font-medium tabular-nums text-ink-primary-light dark:text-ink-primary">
            ৳{Number(price || 0).toLocaleString('en-BD')}
          </span>

          {isOutOfStock ? (
            <span className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
              Unavailable
            </span>
          ) : (
            <button
              type="button"
              onClick={handleAddToCart}
              aria-label={`Add ${title} to cart`}
              title="Add to cart"
              className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-border-hairline-light dark:border-border-hairline bg-surface-light dark:bg-surface text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary hover:border-ink-primary-light dark:hover:border-ink-primary active:scale-95 transition-[color,border-color,transform] duration-150 shrink-0"
            >
              <Plus aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

export default ProductCard;
