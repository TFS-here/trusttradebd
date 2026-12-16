import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { productApi } from '../../api/productApi';
import ProductForm from '../../components/seller/ProductForm';

const CreateProductPage = () => {
  const navigate = useNavigate();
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
      const { data } = await productApi.create({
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
      setApiError(err.response?.data?.message || 'Failed to create product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ProductForm
      pageTitle="New product"
      submitLabel="Publish product"
      submittingLabel="Publishing"
      form={form}
      setForm={setForm}
      images={images}
      setImages={setImages}
      errors={errors}
      apiError={apiError}
      loading={loading}
      onSubmit={handleSubmit}
    />
  );
};

export default CreateProductPage;
