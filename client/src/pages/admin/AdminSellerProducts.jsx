import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { productApi } from '../../api/productApi';
import { useFeedback } from '../../context/FeedbackContext';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';

const AdminSellerProducts = () => {
  const { id } = useParams();
  const { toast, confirm, prompt } = useFeedback();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await adminApi.getUserProducts(id);
      setProducts(data.data.products);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch products');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleToggleBan = async (product) => {
    if (product.isBanned) {
      const ok = await confirm({
        title: 'Unban product',
        message: 'This product will become visible to buyers in the marketplace again.',
        confirmLabel: 'Unban product',
      });
      if (!ok) return;
      try {
        await adminApi.unbanProduct(product._id);
        setProducts((prev) =>
          prev.map((p) => (p._id === product._id ? { ...p, isBanned: false, bannedReason: '' } : p))
        );
        toast.success('Product unbanned');
      } catch (err) {
        toast.error('Failed to unban product: ' + (err.response?.data?.message || err.message));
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
      try {
        await adminApi.banProduct(product._id, reason);
        setProducts((prev) =>
          prev.map((p) => (p._id === product._id ? { ...p, isBanned: true, bannedReason: reason } : p))
        );
        toast.success('Product banned');
      } catch (err) {
        toast.error('Failed to ban product: ' + (err.response?.data?.message || err.message));
      }
    }
  };

  const handleDelete = async (productId) => {
    const ok = await confirm({
      title: 'Delete product',
      message: 'This listing will be permanently removed and cannot be recovered.',
      confirmLabel: 'Delete product',
      danger: true,
    });
    if (!ok) return;
    try {
      await productApi.remove(productId);
      setProducts((prev) => prev.filter((p) => p._id !== productId));
      toast.success('Product deleted');
    } catch (err) {
      toast.error('Failed to delete product: ' + (err.response?.data?.message || err.message));
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="space-y-2">
        <Button as={Link} to="/admin/users" variant="ghost" size="sm" className="px-0">
          <ArrowLeft aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
          <span>Back to users</span>
        </Button>
        <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
          Seller products
        </h1>
        <p className="font-mono tabular-nums text-[13px] text-ink-tertiary-light dark:text-ink-tertiary">
          Seller #{id ? id.slice(-8).toUpperCase() : '—'}
        </p>
      </div>

      {loading ? (
        <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="py-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-sm bg-border-hairline-light dark:bg-border-hairline shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-48 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
                <div className="h-3 w-24 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="py-12 text-center border-y border-border-hairline-light dark:border-border-hairline text-[14px] text-status-hold-light dark:text-[#D17B84]">
          {error}
        </div>
      ) : products.length === 0 ? (
        <div className="py-12 text-center border-y border-border-hairline-light dark:border-border-hairline text-[14px] text-ink-secondary-light dark:text-ink-secondary">
          This seller has no products
        </div>
      ) : (
        <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
          {products.map((product) => (
            <div
              key={product._id}
              className={`flex flex-col sm:flex-row sm:items-center gap-4 py-4 px-2 hover:bg-surface-light dark:hover:bg-surface transition-colors duration-150 ${
                product.isBanned ? 'opacity-65' : ''
              }`}
            >
              <div className="flex items-center gap-3.5 flex-1 min-w-0">
                <img
                  src={product.images?.[0] || '/placeholder-product.jpg'}
                  alt={product.title}
                  className="w-12 h-12 rounded-sm object-cover bg-canvas-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline shrink-0"
                  onError={(e) => {
                    e.target.src = '/placeholder-product.jpg';
                  }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link
                      to={`/products/${product._id}`}
                      className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary hover:text-brand-light-500 dark:hover:text-brand-400 truncate"
                    >
                      {product.title}
                    </Link>
                    {product.isBanned && <Badge variant="hold">Banned</Badge>}
                    {!product.isActive && !product.isBanned && <Badge variant="neutral">Inactive</Badge>}
                  </div>
                  <div className="flex items-center gap-4 font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary mt-0.5">
                    <span>৳{product.price.toLocaleString('en-BD')}</span>
                    <span>Stock {product.stock}</span>
                    <span>{product.hasSold ? 'Has sales' : 'No sales'}</span>
                  </div>
                  {product.isBanned && product.bannedReason && (
                    <p className="text-[12px] text-status-hold-light dark:text-[#D17B84] truncate mt-1">
                      Reason: {product.bannedReason}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Button variant="ghost" size="sm" onClick={() => handleToggleBan(product)}>
                  {product.isBanned ? 'Unban' : 'Ban'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(product._id)}
                  className="text-status-hold-light dark:text-[#D17B84]"
                >
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminSellerProducts;
