import { useState, useEffect } from 'react';
import { useNavigate, Link, useParams } from 'react-router-dom';
import { productApi } from '../../api/productApi';
import { useProduct } from '../../hooks/useProduct';
import ProductForm from '../../components/seller/ProductForm';
import Button from '../../components/ui/Button';

const EditProductPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { product, loading: initialLoading, error: initialError } = useProduct(id);

  const [form, setForm] = useState({
    title: '',
    description: '',
    price: '',
    stock: '',
    category: '',
    tags: '',
  });
  const [images, setImages] = useState(['']);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    if (product) {
      setForm({
        title: product.title || '',
        description: product.description || '',
        price: product.price ? String(product.price) : '',
        stock: product.stock !== undefined ? String(product.stock) : '',
        category: product.category || '',
        tags: Array.isArray(product.tags) ? product.tags.join(', ') : '',
      });
      if (Array.isArray(product.images) && product.images.length > 0) {
        setImages(product.images);
      }
    }
  }, [product]);

  const validate = () => {
    const e = {};
    if (!form.title.trim() || form.title.trim().length < 3) {
      e.title = 'Title must be at least 3 characters';
    }
    if (!form.description.trim() || form.description.trim().length < 10) {
      e.description = 'Description must be at least 10 characters';
    }
    if (!form.price || Number.isNaN(Number(form.price)) || Number(form.price) <= 0) {
      e.price = 'Enter a price greater than ৳0';
    }
    if (form.stock === '' || Number.isNaN(Number(form.stock)) || Number(form.stock) < 0) {
      e.stock = 'Enter a valid stock quantity of 0 or more';
    }
    if (!form.category) {
      e.category = 'Select a product category';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setApiError('');
    try {
      const { data } = await productApi.update(id, {
        title: form.title.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        stock: parseInt(form.stock, 10),
        category: form.category,
        images: images.map((u) => u.trim()).filter(Boolean),
        tags: form.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      });
      navigate(`/products/${data.data.product._id}`, { replace: true });
    } catch (err) {
      setApiError(err.response?.data?.message || 'Failed to update product');
    } finally {
      setLoading(false);
    }
  };

  if (initialLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="h-9 w-48 rounded-sm bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
        <div className="h-80 rounded-md bg-surface-light dark:bg-surface border border-border-hairline-light dark:border-border-hairline" />
      </div>
    );
  }

  if (initialError || !product) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <p className="text-[15px] text-ink-secondary-light dark:text-ink-secondary">
          {initialError || 'Product not found'}
        </p>
        <Button as={Link} to="/seller/products" variant="secondary" size="sm">
          Back to products
        </Button>
      </div>
    );
  }

  return (
    <ProductForm
      pageTitle="Edit product"
      submitLabel="Save changes"
      submittingLabel="Saving"
      form={form}
      setForm={setForm}
      images={images}
      setImages={setImages}
      errors={errors}
      apiError={apiError}
      loading={loading}
      onSubmit={handleSubmit}
      rating={product.rating || 0}
      reviewCount={product.reviewCount || 0}
    />
  );
};

export default EditProductPage;
