import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart, Star } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import { getOptimizedImageSrc } from '../../utils/safeUrl';
import StockBadge from './StockBadge';
import Button from '../ui/Button';

const ProductCard = ({ product, onAddToCart, showSeller = true, isLcpPriority = false }) => {
  const { _id, title, price, images, rating, reviewCount, stock, isActive, seller } = product;
  const isOutOfStock = stock === 0 || !isActive;
  const isLowStock = !isOutOfStock && stock > 0 && stock <= 5;
  const primaryImage = getOptimizedImageSrc(images?.[0], '/placeholder-product.jpg', 500);

  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useFeedback();

  const handleAddToCart = (e) => {
    e.preventDefault();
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

  const handleBuyNow = (e) => {
    e.preventDefault();
    if (isOutOfStock) return;
    if (!user) {
      toast.info('Sign in to buy products');
      navigate('/login');
      return;
    }
    if (user.role === 'admin' || user.role === 'seller') {
      toast.error('Sellers and admins cannot buy products');
      return;
    }
    if (onAddToCart) onAddToCart(product);
    navigate('/checkout');
  };

  return (
    <article
      className={`bg-surface-light dark:bg-surface border rounded-md overflow-hidden flex flex-col transition-colors duration-150 ${
        isOutOfStock
          ? 'border-border-hairline-light dark:border-border-hairline opacity-65'
          : 'border-border-light dark:border-border hover:border-brand-400 dark:hover:border-brand-400'
      }`}
    >
      {/* Product image */}
      <Link
        to={`/products/${_id}`}
        className="relative block aspect-square bg-canvas-light dark:bg-surface-raised overflow-hidden rounded-t-md border-b border-border-hairline-light dark:border-border-hairline"
      >
        <img
          src={primaryImage}
          alt={title}
          width="400"
          height="400"
          loading={isLcpPriority ? 'eager' : 'lazy'}
          fetchpriority={isLcpPriority ? 'high' : 'auto'}
          decoding="async"
          className="w-full h-full object-cover"
          onError={(e) => {
            e.target.src = '/placeholder-product.jpg';
          }}
        />

        {(isOutOfStock || isLowStock) && (
          <div className="absolute top-3 left-3 bg-surface-light/95 dark:bg-surface/95 rounded-sm">
            <StockBadge stock={stock} />
          </div>
        )}
      </Link>

      {/* Body — 12px on xs, 16px on sm+ */}
      <div className="flex flex-col flex-1 p-3 sm:p-4 gap-2 min-w-0">
        {showSeller && seller && (
          <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary truncate">
            {seller.sellerProfile?.shopName || seller.name}
          </p>
        )}

        <Link to={`/products/${_id}`}>
          <h3 className="text-[15px] sm:text-[17px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary line-clamp-2 hover:text-brand-light-500 dark:hover:text-brand-400 transition-colors duration-150">
            {title}
          </h3>
        </Link>

        {reviewCount > 0 && (
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5" aria-label={`Rated ${rating.toFixed(1)} out of 5`}>
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  aria-hidden="true"
                  strokeWidth={1.5}
                  className={`w-3.5 h-3.5 ${
                    s <= Math.round(rating)
                      ? 'text-seal-light dark:text-seal fill-current'
                      : 'text-ink-tertiary-light dark:text-ink-tertiary'
                  }`}
                />
              ))}
            </div>
            <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
              ({reviewCount})
            </span>
          </div>
        )}

        <div className="mt-auto pt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono tabular-nums text-[16px] sm:text-[18px] font-semibold text-brand-light-500 dark:text-brand-400">
            ৳{price.toLocaleString('en-BD')}
          </span>
          <div className="flex items-center gap-1.5 ml-auto">
            {!isOutOfStock && (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleAddToCart}
                aria-label={`Add ${title} to cart`}
                title="Add to cart"
                className="px-2 sm:px-2.5"
              >
                <ShoppingCart aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
              </Button>
            )}
            <Button
              variant={isOutOfStock ? 'ghost' : 'primary'}
              size="sm"
              disabled={isOutOfStock}
              onClick={isOutOfStock ? undefined : handleBuyNow}
            >
              {isOutOfStock ? 'Unavailable' : 'Buy now'}
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
};

export default ProductCard;
