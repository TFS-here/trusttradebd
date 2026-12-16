import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Plus, Upload, X } from 'lucide-react';
import { productApi } from '../../api/productApi';
import { useFeedback } from '../../context/FeedbackContext';
import ProductCard from '../product/ProductCard';
import Button from '../ui/Button';

const CATEGORIES = [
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

const inputClass = (hasError) =>
  `w-full rounded-sm px-3.5 py-2.5 text-[15px]/[1.5] bg-surface-light dark:bg-surface-raised border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none transition-colors duration-150 ${
    hasError
      ? 'border-status-hold-light dark:border-status-hold'
      : 'border-border-light dark:border-border focus:border-brand-400'
  }`;

const FormField = ({ label, htmlFor, error, required, hint, children }) => (
  <div>
    <label
      htmlFor={htmlFor}
      className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
    >
      {label}
      {required && (
        <span className="text-status-hold-light dark:text-[#D17B84] ml-0.5">*</span>
      )}
    </label>
    {children}
    {hint && !error && (
      <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary mt-1.5">{hint}</p>
    )}
    {error && (
      <p className="text-[13px] text-status-hold-light dark:text-[#D17B84] mt-1.5">{error}</p>
    )}
  </div>
);

const ImageInput = ({ index, value, onChange, onRemove }) => {
  const [uploading, setUploading] = useState(false);
  const { toast } = useFeedback();

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const { data } = await productApi.uploadImage(formData);
      if (data.status === 'success') {
        onChange(index, data.data.url);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex gap-2 items-center">
      <input
        type="url"
        value={value}
        onChange={(e) => onChange(index, e.target.value)}
        placeholder={`Image URL ${index + 1}`}
        aria-label={`Product image URL ${index + 1}`}
        className={`${inputClass(false)} flex-1`}
      />
      <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2.5 rounded-md border border-border-light dark:border-border bg-transparent text-[13px] font-semibold text-ink-primary-light dark:text-ink-primary hover:bg-canvas-light dark:hover:bg-surface-raised transition-colors duration-150 shrink-0">
        <Upload aria-hidden="true" className="w-3.5 h-3.5" strokeWidth={1.5} />
        <span>{uploading ? 'Uploading' : 'Upload'}</span>
        <input
          type="file"
          className="hidden"
          accept="image/*"
          onChange={handleFileChange}
          disabled={uploading}
        />
      </label>
      {index > 0 && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onRemove(index)}
          aria-label={`Remove image ${index + 1}`}
          className="px-2.5 text-ink-tertiary-light dark:text-ink-tertiary hover:text-status-hold-light dark:hover:text-[#D17B84]"
        >
          <X aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
        </Button>
      )}
    </div>
  );
};

const ProductForm = ({
  pageTitle,
  submitLabel,
  submittingLabel,
  form,
  setForm,
  images,
  setImages,
  errors,
  apiError,
  loading,
  onSubmit,
  rating = 0,
  reviewCount = 0,
}) => {
  const setField = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const updateImage = (i, val) => setImages((p) => p.map((v, idx) => (idx === i ? val : v)));
  const addImage = () => {
    if (images.length < 8) setImages((p) => [...p, '']);
  };
  const removeImage = (i) => setImages((p) => p.filter((_, idx) => idx !== i));

  const checks = [
    { label: 'Title (3+ characters)', done: form.title.trim().length >= 3 },
    { label: 'Description (10+ characters)', done: form.description.trim().length >= 10 },
    { label: 'Price above ৳0', done: Boolean(form.price) && Number(form.price) > 0 },
    { label: 'Stock quantity set', done: form.stock !== '' && Number(form.stock) >= 0 },
    { label: 'Category selected', done: Boolean(form.category) },
    { label: 'At least one image', done: images.some((u) => u.trim()) },
  ];
  const allDone = checks.every((c) => c.done);

  const parsedPrice = Number(form.price);
  const parsedStock = parseInt(form.stock, 10);
  const previewProduct = {
    _id: 'preview',
    title: form.title.trim() || 'Product title preview',
    price: !Number.isNaN(parsedPrice) && parsedPrice > 0 ? parsedPrice : 0,
    images: images.map((u) => u.trim()).filter(Boolean),
    rating,
    reviewCount,
    stock: !Number.isNaN(parsedStock) && parsedStock >= 0 ? parsedStock : 10,
    isActive: true,
    category: form.category || 'other',
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Button as={Link} to="/seller/products" variant="ghost" size="sm" aria-label="Back to products" className="px-2">
          <ArrowLeft aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
        </Button>
        <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
          {pageTitle}
        </h1>
      </div>

      <form onSubmit={onSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left — Level 1 Form Sections */}
        <div className="lg:col-span-7 space-y-5">
          <section className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-4">
            <h2 className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
              Basic information
            </h2>

            <FormField label="Product title" htmlFor="prod-title" error={errors.title} required>
              <input
                id="prod-title"
                type="text"
                className={inputClass(Boolean(errors.title))}
                placeholder="Wireless noise-cancelling headphones"
                value={form.title}
                onChange={setField('title')}
                maxLength={120}
              />
            </FormField>

            <FormField
              label="Description"
              htmlFor="prod-desc"
              error={errors.description}
              required
              hint="Describe condition, specifications, and included accessories"
            >
              <textarea
                id="prod-desc"
                rows={5}
                className={`${inputClass(Boolean(errors.description))} resize-none`}
                placeholder="Enter product details"
                value={form.description}
                onChange={setField('description')}
                maxLength={2000}
              />
              <p className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary mt-1 text-right">
                {form.description.length} / 2000
              </p>
            </FormField>

            <FormField label="Category" htmlFor="prod-category" error={errors.category} required>
              <select
                id="prod-category"
                className={inputClass(Boolean(errors.category))}
                value={form.category}
                onChange={setField('category')}
              >
                <option value="">Select a category</option>
                {CATEGORIES.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Tags" htmlFor="prod-tags" hint="Comma-separated search keywords">
              <input
                id="prod-tags"
                type="text"
                className={inputClass(false)}
                placeholder="wireless, audio, bluetooth"
                value={form.tags}
                onChange={setField('tags')}
              />
            </FormField>
          </section>

          <section className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-4">
            <h2 className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
              Pricing and stock
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Price (BDT)" htmlFor="prod-price" error={errors.price} required>
                <div className="relative">
                  <span className="font-mono text-[15px] text-ink-tertiary-light dark:text-ink-tertiary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                    ৳
                  </span>
                  <input
                    id="prod-price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    className={`${inputClass(Boolean(errors.price))} pl-8 font-mono tabular-nums`}
                    placeholder="0.00"
                    value={form.price}
                    onChange={setField('price')}
                  />
                </div>
              </FormField>

              <FormField
                label="Stock quantity"
                htmlFor="prod-stock"
                error={errors.stock}
                required
                hint="Available units"
              >
                <input
                  id="prod-stock"
                  type="number"
                  min="0"
                  step="1"
                  className={`${inputClass(Boolean(errors.stock))} font-mono tabular-nums`}
                  placeholder="10"
                  value={form.stock}
                  onChange={setField('stock')}
                />
              </FormField>
            </div>
          </section>

          <section className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-6 space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary">
                Product images
              </h2>
              <span className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                {images.filter((u) => u.trim()).length} / 8
              </span>
            </div>
            <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary">
              Upload files or paste image URLs. The first image is used as the cover photo.
            </p>
            <div className="space-y-2.5">
              {images.map((url, i) => (
                <ImageInput
                  key={i}
                  index={i}
                  value={url}
                  onChange={updateImage}
                  onRemove={removeImage}
                />
              ))}
            </div>
            {images.length < 8 && (
              <Button variant="secondary" size="sm" onClick={addImage} className="w-full">
                <Plus aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
                <span>Add image slot</span>
              </Button>
            )}
          </section>
        </div>

        {/* Right — Live ProductCard preview + checklist */}
        <aside className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
          <div className="space-y-2.5">
            <p className="text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary">
              Live buyer card preview
            </p>
            <div className="pointer-events-none select-none" aria-hidden="true">
              <ProductCard product={previewProduct} showSeller={false} />
            </div>
          </div>

          <div className="bg-surface-light dark:bg-surface border border-border-light dark:border-border rounded-md p-5 space-y-3">
            <h2 className="text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary">
              Listing requirements
            </h2>
            <ul className="space-y-2">
              {checks.map(({ label, done }) => (
                <li key={label} className="flex items-center gap-2.5 text-[13px]">
                  <span
                    aria-hidden="true"
                    className={`w-3.5 h-3.5 rounded-full shrink-0 ${
                      done
                        ? 'bg-brand-light-500 dark:bg-brand-500'
                        : 'border border-border-light dark:border-border'
                    }`}
                  />
                  <span
                    className={
                      done
                        ? 'text-ink-primary-light dark:text-ink-primary'
                        : 'text-ink-tertiary-light dark:text-ink-tertiary'
                    }
                  >
                    {label}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {apiError && (
            <p
              role="alert"
              className="text-[13px] text-status-hold-light dark:text-[#D17B84] border border-status-hold-light dark:border-status-hold rounded-md px-4 py-3 bg-surface-light dark:bg-surface"
            >
              {apiError}
            </p>
          )}

          <div className="space-y-2">
            <Button type="submit" variant="primary" loading={loading} disabled={!allDone} className="w-full py-3">
              {loading ? submittingLabel : submitLabel}
            </Button>
            <Button as={Link} to="/seller/products" variant="ghost" className="w-full">
              Cancel
            </Button>
          </div>
        </aside>
      </form>
    </div>
  );
};

export default ProductForm;
