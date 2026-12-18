const mongoose = require('mongoose');
const Product = require('../models/Product.model');
const ApiError = require('../utils/apiError');
const { isSafeHttpsUrl } = require('../utils/urlSecurity');

const validateImageUrls = (images) => {
  if (images === undefined) return [];
  if (!Array.isArray(images)) return null;
  const cleaned = [];
  for (const img of images) {
    if (typeof img !== 'string' || !isSafeHttpsUrl(img, { requireHttps: true })) {
      return null;
    }
    cleaned.push(img.trim());
  }
  return cleaned;
};

const validateTags = (tags) => {
  if (!Array.isArray(tags)) return [];
  return tags
    .filter((t) => typeof t === 'string' && t.trim())
    .map((t) => t.trim().slice(0, 40))
    .slice(0, 15);
};

// ── Helpers ───────────────────────────────────────────────────────

/**
 * Parses and validates query params for listing/filtering products.
 * Centralised here so both getProducts and searchProducts use the same logic.
 */
const buildProductQuery = (query) => {
  const filter = { isBanned: false, isActive: true };
  const {
    category,
    minPrice,
    maxPrice,
    inStock,
    search,
    sellerId,
  } = query;

  if (typeof category === 'string' && category.trim()) filter.category = category.trim();
  if (typeof sellerId === 'string' && mongoose.isValidObjectId(sellerId)) {
    filter.seller = sellerId;
  }

  const parsedMin = minPrice !== undefined ? parseFloat(minPrice) : NaN;
  const parsedMax = maxPrice !== undefined ? parseFloat(maxPrice) : NaN;
  if (Number.isFinite(parsedMin) || Number.isFinite(parsedMax)) {
    filter.price = {};
    if (Number.isFinite(parsedMin)) filter.price.$gte = parsedMin;
    if (Number.isFinite(parsedMax)) filter.price.$lte = parsedMax;
  }

  // inStock=true → only products with stock > 0
  if (inStock === 'true') filter.stock = { $gt: 0 };

  // Full-text search using the text index on title/description/tags
  let textSearch = null;
  if (typeof search === 'string' && search.trim()) {
    textSearch = { $text: { $search: search.trim().slice(0, 120) } };
  }

  return { filter: { ...filter, ...textSearch }, hasTextSearch: !!textSearch };
};

// ── Controllers ───────────────────────────────────────────────────

/**
 * POST /api/products
 * Seller only — create a new product listing.
 */
const createProduct = async (req, res, next) => {
  try {
    const { title, description, price, stock, category, images, tags } = req.body;

    // Basic validation
    const errors = [];
    if (!title?.trim()) errors.push({ field: 'title', message: 'Title is required.' });
    if (!description?.trim()) errors.push({ field: 'description', message: 'Description is required.' });
    if (!price || isNaN(price) || Number(price) <= 0)
      errors.push({ field: 'price', message: 'Price must be a positive number.' });
    if (stock === undefined || isNaN(stock) || Number(stock) < 0)
      errors.push({ field: 'stock', message: 'Stock must be 0 or greater.' });
    if (!category) errors.push({ field: 'category', message: 'Category is required.' });

    if (errors.length > 0) return next(ApiError.badRequest('Validation failed.', errors));

    const validImages = validateImageUrls(images);
    if (validImages === null) {
      return next(ApiError.badRequest('All product images must be valid HTTPS URLs.'));
    }

    const product = await Product.create({
      title: title.trim(),
      description: description.trim(),
      price: parseFloat(Number(price).toFixed(2)),
      stock: parseInt(stock, 10),
      category,
      images: validImages,
      tags: validateTags(tags),
      seller: req.user._id,
    });

    return res.status(201).json({
      status: 'success',
      message: 'Product created successfully.',
      data: { product },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/products
 * Public — paginated product listing with filters.
 */
const getProducts = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    // Sort options
    const SORT_MAP = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      price_asc: { price: 1 },
      price_desc: { price: -1 },
      rating: { rating: -1 },
      popular: { reviewCount: -1 },
    };
    const sortKey = req.query.sort;
    const sort =
      typeof sortKey === 'string' && Object.prototype.hasOwnProperty.call(SORT_MAP, sortKey)
        ? SORT_MAP[sortKey]
        : SORT_MAP.newest;

    const { filter, hasTextSearch } = buildProductQuery(req.query);

    // If text search, add relevance score sort; omit full description on catalog cards
    const finalSort = hasTextSearch ? { score: { $meta: 'textScore' }, ...sort } : sort;
    const projection = hasTextSearch
      ? {
          title: 1,
          price: 1,
          images: 1,
          category: 1,
          tags: 1,
          stock: 1,
          isActive: 1,
          hasSold: 1,
          seller: 1,
          rating: 1,
          reviewCount: 1,
          createdAt: 1,
          score: { $meta: 'textScore' },
        }
      : { description: 0, bannedReason: 0 };

    const [rawProducts, total] = await Promise.all([
      Product.find(filter, projection)
        .sort(finalSort)
        .skip(skip)
        .limit(limit)
        .populate('seller', 'name sellerProfile.shopName avatar')
        .lean(),
      Product.countDocuments(filter),
    ]);

    const products = rawProducts.map((p) => ({
      ...p,
      id: String(p._id),
      isInStock: (p.stock ?? 0) > 0,
    }));

    if (!req.headers.authorization && !req.headers.cookie) {
      res.set('Cache-Control', 'public, max-age=0, s-maxage=20, stale-while-revalidate=60');
    }

    return res.status(200).json({
      status: 'success',
      data: {
        products,
        pagination: {
          total,
          page,
          limit,
          pages: Math.ceil(total / limit),
          hasNext: page < Math.ceil(total / limit),
          hasPrev: page > 1,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/products/:id
 * Public — get a single product with seller info.
 */
const getProduct = async (req, res, next) => {
  try {
    const product = await Product.findOne({
      _id: req.params.id,
      isBanned: false,
    }).populate('seller', 'name avatar sellerProfile createdAt');

    if (!product) return next(ApiError.notFound('Product'));

    // Don't expose inactive products to the public
    // (sellers can still see their own via getMyProducts)
    if (!product.isActive && req.user?._id?.toString() !== product.seller._id.toString()) {
      return next(ApiError.notFound('Product'));
    }

    // Related products: same category, exclude this product
    const related = await Product.find({
      _id: { $ne: product._id },
      category: product.category,
      isActive: true,
      isBanned: false,
    })
      .sort({ rating: -1 })
      .limit(6)
      .select('title price images rating reviewCount stock isActive');

    return res.status(200).json({
      status: 'success',
      data: { product, related },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/products/:id
 * Seller (own product) or Admin — update product details.
 * Stock and price are updated here; stock reduction on purchase
 * goes through the Order system (Product.decrementStock).
 */
const updateProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return next(ApiError.notFound('Product'));

    // Sellers can only edit their own products
    const isSeller = req.user.role === 'seller';
    const isOwner = product.seller.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (isSeller && !isOwner) {
      return next(ApiError.forbidden('You can only edit your own products.'));
    }
    if (!isSeller && !isAdmin) {
      return next(ApiError.forbidden('Sellers or admins only.'));
    }

    if (product.isBanned && !isAdmin) {
      return next(ApiError.forbidden('Banned products cannot be modified.'));
    }

    const allowed = ['title', 'description', 'price', 'stock', 'category', 'images', 'tags', 'isActive'];
    const updates = {};

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    if (updates.tags !== undefined) {
      updates.tags = validateTags(updates.tags);
    }

    if (updates.isActive !== undefined && typeof updates.isActive !== 'boolean') {
      return next(ApiError.badRequest('isActive must be a boolean.'));
    }

    if (updates.images !== undefined) {
      const validImages = validateImageUrls(updates.images);
      if (validImages === null) {
        return next(ApiError.badRequest('All product images must be valid HTTPS URLs.'));
      }
      updates.images = validImages;
    }

    // Validate price if being updated
    if (updates.price !== undefined) {
      if (isNaN(updates.price) || Number(updates.price) <= 0) {
        return next(ApiError.badRequest('Price must be a positive number.'));
      }
      updates.price = parseFloat(Number(updates.price).toFixed(2));
    }

    // Validate stock if being updated
    if (updates.stock !== undefined) {
      if (isNaN(updates.stock) || Number(updates.stock) < 0) {
        return next(ApiError.badRequest('Stock must be 0 or greater.'));
      }
      updates.stock = parseInt(updates.stock, 10);

      // If seller restocks a previously sold-out product, reactivate it (only if not banned)
      if (updates.stock > 0 && !product.isActive && product.hasSold && !product.isBanned) {
        updates.isActive = true;
      }
    }

    const updated = await Product.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).populate('seller', 'name avatar');

    return res.status(200).json({
      status: 'success',
      message: 'Product updated successfully.',
      data: { product: updated },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/products/:id
 * Seller (own) or Admin — soft delete only.
 * Products with orders (hasSold=true) are deactivated, never removed.
 */
const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return next(ApiError.notFound('Product'));

    const isOwner = product.seller.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return next(ApiError.forbidden('You can only delete your own products.'));
    }

    if (product.hasSold) {
      // Has purchase history → soft delete (deactivate only)
      await Product.findByIdAndUpdate(req.params.id, { isActive: false });
      return res.status(200).json({
        status: 'success',
        message: 'Product deactivated. It cannot be fully deleted because it has purchase history.',
        data: { softDeleted: true },
      });
    }

    // No purchases → safe to hard delete
    await Product.findByIdAndDelete(req.params.id);
    return res.status(200).json({
      status: 'success',
      message: 'Product deleted permanently.',
      data: { softDeleted: false },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/products/my-products
 * Seller only — get all their own products including inactive ones.
 */
const getMyProducts = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, parseInt(req.query.limit, 10) || 20);
    const skip = (page - 1) * limit;

    const filter = { seller: req.user._id };

    // Optional status filter from seller dashboard
    if (req.query.status === 'active') filter.isActive = true;
    if (req.query.status === 'inactive') filter.isActive = false;
    if (req.query.status === 'out_of_stock') filter.stock = 0;

    const [products, total] = await Promise.all([
      Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Product.countDocuments(filter),
    ]);

    return res.status(200).json({
      status: 'success',
      data: {
        products,
        pagination: { total, page, limit, pages: Math.ceil(total / limit) },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/products/:id/restock
 * Seller (own) only — convenience endpoint to add stock quantity.
 * Separate from updateProduct to keep restock UX simple.
 */
const restockProduct = async (req, res, next) => {
  try {
    const { quantity } = req.body;
    const addQty = Number(quantity);

    if (!Number.isInteger(addQty) || addQty < 1 || addQty > 10000) {
      return next(ApiError.badRequest('Quantity must be an integer between 1 and 10,000.'));
    }

    const product = await Product.findById(req.params.id);
    if (!product) return next(ApiError.notFound('Product'));

    const isOwner = product.seller.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return next(ApiError.forbidden('You can only restock your own products.'));
    }

    if (product.isBanned && req.user.role !== 'admin') {
      return next(ApiError.forbidden('Banned products cannot be restocked.'));
    }

    const newStock = product.stock + addQty;

    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      {
        stock: newStock,
        // Reactivate only if not banned
        ...(newStock > 0 && !product.isActive && !product.isBanned ? { isActive: true } : {}),
      },
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      status: 'success',
      message: `Added ${addQty} units. New stock: ${updated.stock}.`,
      data: { product: updated },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createProduct,
  getProducts,
  getProduct,
  updateProduct,
  deleteProduct,
  getMyProducts,
  restockProduct,
};
