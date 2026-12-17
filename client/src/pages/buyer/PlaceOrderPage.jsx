import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { orderApi, walletApi } from '../../api/orderApi';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { getSafeImageSrc } from '../../utils/safeUrl';
import Button from '../../components/ui/Button';

const AddressField = ({ label, name, placeholder, required = true, address, setAddress, fieldErrors }) => {
  const inputId = `checkout-${name}`;
  const hasError = Boolean(fieldErrors[name]);

  return (
    <div>
      <label
        htmlFor={inputId}
        className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
      >
        {label}
        {!required && (
          <span className="ml-1.5 text-ink-tertiary-light dark:text-ink-tertiary font-normal">
            (optional)
          </span>
        )}
      </label>
      <input
        id={inputId}
        value={address[name]}
        onChange={(e) => setAddress((a) => ({ ...a, [name]: e.target.value }))}
        placeholder={placeholder}
        className={`w-full rounded-sm px-3.5 py-3 text-[15px]/[1.4] bg-surface-light dark:bg-surface-raised border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none transition-colors duration-150 ${
          hasError
            ? 'border-status-hold-light dark:border-status-hold'
            : 'border-border-light dark:border-border focus:border-brand-400'
        }`}
      />
      {hasError && (
        <p className="mt-1.5 text-[13px]/[1.4] text-status-hold-light dark:text-[#D17B84]">
          {fieldErrors[name]}
        </p>
      )}
    </div>
  );
};

const PlaceOrderPage = () => {
  const { user, refreshUser } = useAuth();
  const { items: cartItems, totalAmount, clearCart } = useCart();
  const navigate = useNavigate();

  const [address, setAddress] = useState({
    fullName: user?.name || '',
    address: '',
    city: '',
    district: '',
    postalCode: '',
    phone: '',
  });
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setField] = useState({});

  useEffect(() => {
    if (cartItems.length === 0) navigate('/', { replace: true });
  }, [cartItems.length, navigate]);

  useEffect(() => {
    walletApi
      .getBalance()
      .then(({ data }) => setWallet(data.data.wallet))
      .catch(() => {});
  }, []);

  const total = totalAmount;
  const available = wallet?.availableBalance ?? 0;
  const hasFunds = available >= total;

  const validate = () => {
    const e = {};
    if (!address.fullName.trim()) e.fullName = 'Enter the recipient full name';
    if (!address.address.trim()) e.address = 'Enter a street address for delivery';
    if (!address.city.trim()) e.city = 'Enter a city';
    if (!address.phone.trim()) e.phone = 'Enter a contact phone number';
    setField(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    if (!hasFunds) {
      setError(
        `Insufficient wallet balance. You need ৳${total.toLocaleString('en-BD')} and currently have ৳${available.toLocaleString('en-BD')}.`
      );
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { data } = await orderApi.place({
        items: cartItems.map((i) => ({ productId: i._id, quantity: i.quantity })),
        shippingAddress: address,
      });
      clearCart();
      await refreshUser();
      navigate(`/orders/${data.data.order._id}`, { replace: true, state: { justPlaced: true } });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to place order. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const fp = { address, setAddress, fieldErrors };
  if (cartItems.length === 0) return null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
          Checkout
        </h1>
        <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary mt-1">
          Confirm delivery details and lock funds in escrow
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left — Shipping address form (~60%) */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-5">
          <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-4">
            <h2 className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
              Shipping address
            </h2>

            <AddressField label="Full name" name="fullName" placeholder="Rahim Uddin" {...fp} />
            <AddressField
              label="Street address"
              name="address"
              placeholder="House 12, Road 5, Block C"
              {...fp}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <AddressField label="City" name="city" placeholder="Dhaka" {...fp} />
              <AddressField label="District" name="district" placeholder="Dhaka" required={false} {...fp} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <AddressField label="Postal code" name="postalCode" placeholder="1207" required={false} {...fp} />
              <AddressField label="Phone number" name="phone" placeholder="01XXXXXXXXX" {...fp} />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="border border-status-hold-light dark:border-status-hold rounded-md px-4 py-3 text-[13px] text-status-hold-light dark:text-[#D17B84] bg-surface-light dark:bg-surface"
            >
              {error}
            </div>
          )}

          <Button type="submit" variant="primary" loading={loading} disabled={!hasFunds} className="w-full py-3">
            Place order
          </Button>

          <p className="text-[13px] text-ink-tertiary-light dark:text-ink-tertiary">
            Funds stay locked in escrow until delivery is confirmed and the 24-hour inspection window finishes.
          </p>
        </form>

        {/* Right — Sticky order summary (~40%) */}
        <aside className="lg:col-span-5">
          <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-5 sticky top-20 space-y-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
                Order summary
              </h2>
              <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                {cartItems.length} item{cartItems.length !== 1 ? 's' : ''}
              </span>
            </div>

            {/* Line items with hairline dividers */}
            <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
              {cartItems.map((item) => (
                <div key={item._id} className="flex items-center gap-3 py-3">
                  <img
                    src={getSafeImageSrc(item.image)}
                    alt={item.title}
                    className="w-12 h-12 rounded-sm object-cover bg-canvas-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline shrink-0"
                    onError={(e) => {
                      e.target.src = '/placeholder-product.jpg';
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-medium text-ink-primary-light dark:text-ink-primary line-clamp-1">
                      {item.title}
                    </p>
                    <p className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary mt-0.5">
                      Qty {item.quantity} × ৳{item.price.toLocaleString('en-BD')}
                    </p>
                  </div>
                  <p className="font-mono tabular-nums text-[14px] font-medium text-ink-primary-light dark:text-ink-primary shrink-0">
                    ৳{(item.price * item.quantity).toLocaleString('en-BD')}
                  </p>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="space-y-2">
              <div className="flex justify-between text-[13px] text-ink-secondary-light dark:text-ink-secondary">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">৳{total.toLocaleString('en-BD')}</span>
              </div>
              <div className="flex justify-between text-[13px] text-ink-secondary-light dark:text-ink-secondary">
                <span>Escrow protection</span>
                <span>Included</span>
              </div>
              <div className="flex justify-between items-baseline pt-2 border-t border-border-hairline-light dark:border-border-hairline">
                <span className="text-[15px] font-semibold text-ink-primary-light dark:text-ink-primary">
                  Order total
                </span>
                <span className="font-mono tabular-nums text-[20px] font-semibold text-ink-primary-light dark:text-ink-primary">
                  ৳{total.toLocaleString('en-BD')}
                </span>
              </div>
            </div>

            {/* Inline wallet balance sufficiency check directly under order total */}
            {wallet && (
              hasFunds ? (
                <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary pt-1">
                  Wallet balance:{' '}
                  <span className="font-mono tabular-nums text-ink-primary-light dark:text-ink-primary font-medium">
                    ৳{available.toLocaleString('en-BD')}
                  </span>{' '}
                  available — sufficient for this order
                </p>
              ) : (
                <div className="border border-status-hold-light dark:border-status-hold rounded-md p-3.5 space-y-3 bg-canvas-light dark:bg-surface-raised">
                  <div className="space-y-1">
                    <p className="text-[13px] font-semibold text-ink-primary-light dark:text-ink-primary">
                      Insufficient wallet balance
                    </p>
                    <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary">
                      Available{' '}
                      <span className="font-mono tabular-nums">৳{available.toLocaleString('en-BD')}</span>, need{' '}
                      <span className="font-mono tabular-nums font-medium text-status-hold-light dark:text-[#D17B84]">
                        ৳{(total - available).toLocaleString('en-BD')}
                      </span>{' '}
                      more to place this order
                    </p>
                  </div>
                  <Button as={Link} to="/wallet" variant="primary" size="sm" className="w-full">
                    Top up wallet
                  </Button>
                </div>
              )
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};

export default PlaceOrderPage;
