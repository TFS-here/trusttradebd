import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Check, Minus, Plus, ShieldCheck, Star } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import { useProduct } from '../../hooks/useProduct';
import { productApi } from '../../api/productApi';
import { adminApi } from '../../api/adminApi';
import { getSafeImageSrc } from '../../utils/safeUrl';
import StockBadge from '../../components/product/StockBadge';
import ProductCard from '../../components/product/ProductCard';
import ReviewSection from '../../components/review/ReviewSection';
import QASection from '../../components/review/QASection';
import WriteReview from '../../components/review/WriteReview';
import Button from '../../components/ui/Button';

const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const SellerAvatar = ({ seller }) => {
  const [failed, setFailed] = useState(false);
  const safeAvatar = getSafeImageSrc(seller?.avatar, null);

  if (safeAvatar && !failed) {
    return (
      <img
        src={safeAvatar}
        alt={seller.name || 'Seller'}
        onError={() => setFailed(true)}
        className="w-10 h-10 rounded-md object-cover border border-border-hairline-light dark:border-border-hairline shrink-0"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="w-10 h-10 rounded-md bg-canvas-light dark:bg-surface-raised border border-border-light dark:border-border text-[13px] font-semibold text-ink-primary-light dark:text-ink-primary flex items-center justify-center shrink-0"
    >
      {getInitials(seller?.sellerProfile?.shopName || seller?.name)}
    </span>
  );
};

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { product, related, loading, error } = useProduct(id);
  const { addItem } = useCart();
  const { user } = useAuth();
  const { toast, confirm, prompt } = useFeedback();

  const [deleting, setDeleting] = useState(false);
  const [banning, setBanning] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [cartFeedback, setCartFeedback] = useState(false);

  const handleDeleteProduct = async () => {
    const ok = await confirm({
      title: 'Delete product',
      message: 'This listing will be permanently removed and cannot be recovered.',
      confirmLabel: 'Delete product',
      danger: true,
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await productApi.remove(id);
      toast.success('Product deleted');
      navigate('/');
    } catch (err) {
      toast.error('Failed to delete product: ' + (err.response?.data?.message || err.message));
      setDeleting(false);
    }
  };

  const handleToggleBan = async () => {
    if (product.isBanned) {
      const ok = await confirm({
        title: 'Unban product',
        message: 'This product will become visible to buyers in the marketplace again.',
        confirmLabel: 'Unban product',
      });
      if (!ok) return;
      setBanning(true);
      try {
        await adminApi.unbanProduct(id);
        window.location.reload();
      } catch (err) {
        toast.error('Failed to unban product: ' + (err.response?.data?.message || err.message));
        setBanning(false);
      }
    } else {
      const reason = await prompt({
        title: 'Ban product',
        label: 'Reason for ban',
        placeholder: 'Describe the policy or listing violation',
        confirmLabel: 'Ban product',
        multiline: true,
      });
      if (!reason) return;
      setBanning(true);
      try {
        await adminApi.banProduct(id, reason);
        window.location.reload();
      } catch (err) {
        toast.error('Failed to ban product: ' + (err.response?.data?.message || err.message));
        setBanning(false);
      }
    }
  };

  const isOutOfStock = !product || product.stock === 0 || !product.isActive;
  const maxQty = product ? Math.min(product.stock, 10) : 1;

  const handleAddToCart = () => {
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

    const { replaced } = addItem(product, quantity);
    if (replaced) {
      toast.info('Cart updated to this seller (single-seller escrow rule)');
    } else {
      toast.success('Added to cart');
    }
    setCartFeedback(true);
    setTimeout(() => setCartFeedback(false), 2000);
  };

  const handleBuyNow = () => {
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

    addItem(product, quantity);
    navigate('/checkout');
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
          <div className="aspect-square rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
          <div className="space-y-4">
            <div className="h-7 rounded-sm bg-border-hairline-light dark:bg-border-hairline w-3/4" />
            <div className="h-5 rounded-sm bg-border-hairline-light dark:bg-border-hairline w-1/3" />
            <div className="h-10 rounded-sm bg-border-hairline-light dark:bg-border-hairline w-1/2" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <p className="text-[16px] text-ink-secondary-light dark:text-ink-secondary">
          {error || 'Product not found'}
        </p>
        <Button as={Link} to="/" variant="secondary" size="sm">
          Back to marketplace
        </Button>
      </div>
    );
  }

  const { title, description, price, images, rating, reviewCount, stock, seller, category, tags } = product;
  const sellerVerified = Boolean(seller?.isVerified || seller?.sellerProfile?.isVerified);
  const sellerName = seller?.sellerProfile?.shopName || seller?.name || 'Seller';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* Admin moderation strip — strictly separated at top */}
      {user?.role === 'admin' && (
        <div className="mb-6 flex items-center justify-between gap-3 flex-wrap rounded-md border border-status-hold-light dark:border-status-hold bg-surface-light dark:bg-surface px-4 py-2.5">
          <div className="text-[13px] text-ink-primary-light dark:text-ink-primary">
            <span className="font-semibold">Admin controls</span>
            {product.isBanned && (
              <span className="ml-2 text-ink-secondary-light dark:text-ink-secondary">
                Listing currently banned{product.bannedReason ? ` (${product.bannedReason})` : ''}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={handleToggleBan} loading={banning}>
              {product.isBanned ? 'Unban product' : 'Ban product'}
            </Button>
            <Button variant="danger" size="sm" onClick={handleDeleteProduct} loading={deleting}>
              Delete product
            </Button>
          </div>
        </div>
      )}

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px] text-ink-tertiary-light dark:text-ink-tertiary mb-6 overflow-x-auto whitespace-nowrap">
        <Link to="/" className="hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/" className="hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150">
          Products
        </Link>
        <span aria-hidden="true">/</span>
        <span className="capitalize">{category}</span>
        <span aria-hidden="true">/</span>
        <span className="text-ink-secondary-light dark:text-ink-secondary truncate">{title}</span>
      </nav>

      {/* Main 2-column detail grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 mb-14">
        {/* Gallery */}
        <div className="space-y-3">
          <div className="aspect-square rounded-md overflow-hidden bg-surface-light dark:bg-surface border border-border-light dark:border-border">
            <img
              src={getSafeImageSrc(images?.[selectedImage])}
              alt={title}
              className="w-full h-full object-cover"
              onError={(e) => {
                e.target.src = '/placeholder-product.jpg';
              }}
            />
          </div>

          {images?.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelectedImage(i)}
                  aria-label={`View image ${i + 1}`}
                  className={`shrink-0 w-14 h-14 rounded-sm overflow-hidden border transition-colors duration-150 ${
                    i === selectedImage
                      ? 'border-2 border-brand-light-500 dark:border-brand-500'
                      : 'border-border-light dark:border-border hover:border-ink-tertiary-light dark:hover:border-ink-tertiary'
                  }`}
                >
                  <img src={getSafeImageSrc(img)} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info column */}
        <div className="flex flex-col gap-5">
          <div className="space-y-2.5">
            <h1 className="text-[28px] sm:text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
              {title}
            </h1>

            <div className="flex items-center gap-3 flex-wrap">
              <StockBadge stock={stock} showCount />
              {reviewCount > 0 && (
                <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary">
                  <Star aria-hidden="true" strokeWidth={1.5} className="w-4 h-4 text-seal-light dark:text-seal fill-current" />
                  <span className="font-mono tabular-nums">
                    {rating.toFixed(1)}, {reviewCount.toLocaleString('en-BD')} review{reviewCount !== 1 ? 's' : ''}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Price */}
          <div className="font-mono tabular-nums text-[32px]/[1.2] font-semibold text-ink-primary-light dark:text-ink-primary">
            ৳{price.toLocaleString('en-BD')}
          </div>

          {/* Seller shop card (Level 1) */}
          {seller && (
            <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <SellerAvatar seller={seller} />
                <div className="min-w-0">
                  <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">Sold by</p>
                  <p className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary truncate">
                    {sellerName}
                  </p>
                </div>
              </div>
              {sellerVerified && (
                <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-brand-light-500 dark:text-brand-400 shrink-0">
                  <ShieldCheck aria-hidden="true" className="w-4 h-4 text-seal-light dark:text-seal" strokeWidth={1.75} />
                  <span>Verified seller</span>
                </span>
              )}
            </div>
          )}

          {/* Quantity stepper + Purchase actions */}
          {!isOutOfStock ? (
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div
                aria-label="Quantity"
                className="inline-flex items-center self-start border border-border-light dark:border-border rounded-sm bg-surface-light dark:bg-surface"
              >
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  aria-label="Decrease quantity"
                  className="px-2.5"
                >
                  <Minus aria-hidden="true" className="w-3.5 h-3.5" strokeWidth={1.5} />
                </Button>
                <span className="w-10 text-center font-mono tabular-nums text-[14px] font-medium text-ink-primary-light dark:text-ink-primary">
                  {quantity}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  disabled={quantity >= maxQty}
                  aria-label="Increase quantity"
                  className="px-2.5"
                >
                  <Plus aria-hidden="true" className="w-3.5 h-3.5" strokeWidth={1.5} />
                </Button>
              </div>

              <div className="flex flex-1 items-center gap-2.5">
                <Button variant="secondary" onClick={handleAddToCart} className="flex-1">
                  {cartFeedback ? (
                    <>
                      <Check aria-hidden="true" className="w-4 h-4 text-brand-light-500 dark:text-brand-400" strokeWidth={1.75} />
                      <span>Added to cart</span>
                    </>
                  ) : (
                    'Add to cart'
                  )}
                </Button>

                <Button variant="primary" onClick={handleBuyNow} className="flex-1 whitespace-nowrap">
                  Buy now
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="secondary" disabled className="w-full">
              Out of stock
            </Button>
          )}

          {/* Description */}
          <div className="pt-4 border-t border-border-hairline-light dark:border-border-hairline space-y-2">
            <h2 className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary">
              Description
            </h2>
            <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary whitespace-pre-line">
              {description}
            </p>
          </div>

          {/* Tags */}
          {tags?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="text-[12px] rounded-sm border border-border-hairline-light dark:border-border-hairline text-ink-secondary-light dark:text-ink-secondary px-2.5 py-0.5 capitalize"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Reviews section (Level 0 ledger list) */}
      <section className="pt-10 mb-14 border-t border-border-hairline-light dark:border-border-hairline space-y-6">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-[24px]/[1.3] font-semibold text-ink-primary-light dark:text-ink-primary">
            Customer reviews
          </h2>
          {product.reviewCount > 0 && (
            <span className="font-mono tabular-nums text-[13px] text-ink-tertiary-light dark:text-ink-tertiary">
              ({product.reviewCount})
            </span>
          )}
        </div>

        <WriteReview productId={product._id} onSubmitted={() => window.location.reload()} />

        <ReviewSection
          productId={product._id}
          avgRating={product.rating}
          reviewCount={product.reviewCount}
          sellerId={product.seller?._id || product.seller}
        />
      </section>

      {/* Q&A section (Level 0 ledger list) */}
      <section className="pt-10 mb-14 border-t border-border-hairline-light dark:border-border-hairline">
        <QASection productId={product._id} sellerId={product.seller?._id || product.seller} />
      </section>

      {/* Related products */}
      {related?.length > 0 && (
        <section className="pt-10 border-t border-border-hairline-light dark:border-border-hairline">
          <h2 className="text-[24px]/[1.3] font-semibold text-ink-primary-light dark:text-ink-primary mb-5">
            Related products
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {related.map((p) => (
              <ProductCard key={p._id} product={p} showSeller={false} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export default ProductDetail;
