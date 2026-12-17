import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, ShieldCheck, ShoppingCart, X } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { getSafeImageSrc } from '../../utils/safeUrl';
import Button from '../ui/Button';

const CartItem = ({ item }) => {
  const { updateQuantity, removeItem } = useCart();

  return (
    <div className="flex gap-3 py-4 border-b border-border-hairline-light dark:border-border-hairline last:border-0">
      <img
        src={getSafeImageSrc(item.image)}
        alt={item.title}
        className="w-16 h-16 rounded-md object-cover bg-canvas-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline shrink-0"
        onError={(e) => {
          e.target.src = '/placeholder-product.jpg';
        }}
      />
      <div className="flex-1 min-w-0">
        <p className="text-[14px]/[1.4] font-medium text-ink-primary-light dark:text-ink-primary line-clamp-2">
          {item.title}
        </p>
        <p className="text-[13px] font-mono tabular-nums text-ink-secondary-light dark:text-ink-secondary mt-1">
          ৳{item.price.toLocaleString('en-BD')}
        </p>
        <div className="flex items-center gap-3 mt-2">
          <div className="inline-flex items-center border border-border-light dark:border-border rounded-sm bg-surface-light dark:bg-surface">
            <button
              type="button"
              onClick={() => updateQuantity(item._id, item.quantity - 1)}
              aria-label={`Decrease quantity of ${item.title}`}
              className="w-7 h-7 flex items-center justify-center text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary transition-colors duration-150"
            >
              <Minus aria-hidden="true" className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
            <span className="w-8 text-center font-mono tabular-nums text-[13px] font-medium text-ink-primary-light dark:text-ink-primary">
              {item.quantity}
            </span>
            <button
              type="button"
              onClick={() => updateQuantity(item._id, item.quantity + 1)}
              disabled={item.quantity >= item.stock}
              aria-label={`Increase quantity of ${item.title}`}
              className="w-7 h-7 flex items-center justify-center text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary disabled:opacity-35 transition-colors duration-150"
            >
              <Plus aria-hidden="true" className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => removeItem(item._id)}
            className="text-[13px] font-medium text-ink-tertiary-light dark:text-ink-tertiary hover:text-status-hold-light dark:hover:text-[#D17B84] transition-colors duration-150"
          >
            Remove
          </button>
        </div>
      </div>
      <p className="text-[14px] font-mono tabular-nums font-medium text-ink-primary-light dark:text-ink-primary shrink-0 pt-0.5">
        ৳{(item.price * item.quantity).toLocaleString('en-BD')}
      </p>
    </div>
  );
};

const CartDrawer = ({ open, onClose }) => {
  const { items, totalItems, totalAmount, clearCart, sellerInfo } = useCart();
  const shopName = sellerInfo?.sellerProfile?.shopName || sellerInfo?.name || '';

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Shopping cart">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-canvas-light/70 dark:bg-canvas/70"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="fixed right-0 top-0 h-full w-full max-w-[384px] flex flex-col bg-surface-light dark:bg-surface-raised border-l border-border-light dark:border-border rounded-l-lg shadow-overlay-light dark:shadow-overlay"
          >
            {/* Header */}
            <div className="flex items-start justify-between px-5 py-4 border-b border-border-hairline-light dark:border-border-hairline">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
                    Cart
                  </h2>
                  {totalItems > 0 && (
                    <span className="font-mono tabular-nums text-[12px] font-medium text-ink-secondary-light dark:text-ink-secondary">
                      ({totalItems})
                    </span>
                  )}
                </div>
                {shopName && (
                  <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary mt-0.5">
                    From {shopName}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close cart"
                className="p-1.5 -mr-1 rounded-md text-ink-secondary-light dark:text-ink-secondary hover:text-ink-primary-light dark:hover:text-ink-primary hover:bg-canvas-light dark:hover:bg-surface transition-colors duration-150"
              >
                <X aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={1.5} />
              </button>
            </div>

            {/* Items */}
            <div className="flex-1 overflow-y-auto px-5">
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center py-12 gap-4">
                  <div className="w-12 h-12 rounded-md bg-canvas-light dark:bg-surface border border-border-light dark:border-border flex items-center justify-center">
                    <ShoppingCart
                      aria-hidden="true"
                      className="w-5 h-5 text-ink-tertiary-light dark:text-ink-tertiary"
                      strokeWidth={1.5}
                    />
                  </div>
                  <div>
                    <p className="text-[15px] font-semibold text-ink-primary-light dark:text-ink-primary">
                      Your cart is empty
                    </p>
                    <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary mt-1">
                      Add items to begin an escrow-protected order
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={onClose}>
                    Continue browsing
                  </Button>
                </div>
              ) : (
                items.map((item) => <CartItem key={item._id} item={item} />)
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="border-t border-border-hairline-light dark:border-border-hairline px-5 py-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] text-ink-secondary-light dark:text-ink-secondary">
                    Subtotal ({totalItems} item{totalItems !== 1 ? 's' : ''})
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-[18px] text-ink-primary-light dark:text-ink-primary">
                    ৳{totalAmount.toLocaleString('en-BD')}
                  </span>
                </div>
                <p className="text-[12px]/[1.4] text-ink-secondary-light dark:text-ink-secondary flex items-center gap-1.5">
                  <ShieldCheck
                    aria-hidden="true"
                    className="w-4 h-4 text-brand-light-500 dark:text-brand-500 shrink-0"
                    strokeWidth={1.5}
                  />
                  <span>Payment held in escrow until delivery is confirmed</span>
                </p>
                <Button
                  as={Link}
                  to="/checkout"
                  state={{ cartItems: items, totalAmount }}
                  onClick={onClose}
                  variant="primary"
                  className="w-full"
                >
                  Proceed to checkout
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearCart}
                  className="w-full text-ink-tertiary-light dark:text-ink-tertiary hover:text-status-hold-light dark:hover:text-[#D17B84]"
                >
                  Clear cart
                </Button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

export default CartDrawer;
