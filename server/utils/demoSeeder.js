/**
 * Demo Seeder — TrustTrade BD
 * ─────────────────────────────────────────────────────────────────
 * Seeds realistic, idempotent demo data for live presentations & FYP demos:
 *   - 1 Admin, 2 Sellers, 2 Buyers (with pre-funded wallets)
 *   - 6 Products across multiple categories
 *   - 5 Orders across escrow states (LOCKED, SHIPPED, DELIVERED, RELEASED, ON_HOLD)
 *   - 1 Pending Dispute (for Admin Dispute Resolution demo)
 *   - Sample Transactions, Reviews, and Product Q&A
 *
 * Usage:
 *   npm run seed:demo
 */

require('dotenv').config();
const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User.model');
const Product = require('../models/Product.model');
const Order = require('../models/Order.model');
const Transaction = require('../models/Transaction.model');
const Dispute = require('../models/Dispute.model');
const Review = require('../models/Review.model');
const Question = require('../models/Question.model');
const SystemSetting = require('../models/SystemSetting.model');

const DEMO_USERS = [
  {
    name: 'TrustTrade Admin',
    email: process.env.ADMIN_SEED_EMAIL || 'admin@trusttrade.bd',
    password: process.env.ADMIN_SEED_PASSWORD || 'Admin@123!',
    role: 'admin',
    phone: '01700000001',
    isVerified: true,
    wallet: { balance: 0, escrowBalance: 0 },
  },
  {
    name: 'Rahim Electronics',
    email: 'seller1@trusttrade.bd',
    password: 'Demo@1234',
    role: 'seller',
    phone: '01711111111',
    isVerified: true,
    wallet: { balance: 4875, escrowBalance: 0 },
    sellerProfile: {
      shopName: 'Dhaka Gadget Hub',
      shopDescription: 'Verified pre-owned & brand-new electronics with 7-day check warranty.',
      totalSales: 12,
      rating: 4.8,
      reviewCount: 1,
    },
  },
  {
    name: 'Karim Books & Lifestyle',
    email: 'seller2@trusttrade.bd',
    password: 'Demo@1234',
    role: 'seller',
    phone: '01822222222',
    isVerified: true,
    wallet: { balance: 2400, escrowBalance: 0 },
    sellerProfile: {
      shopName: 'Nilkhet & More',
      shopDescription: 'Engineering textbooks, mechanical keyboards, and home essentials.',
      totalSales: 7,
      rating: 4.5,
      reviewCount: 0,
    },
  },
  {
    name: 'Tasnim Ahmed',
    email: 'buyer1@trusttrade.bd',
    password: 'Demo@1234',
    role: 'buyer',
    phone: '01933333333',
    isVerified: true,
    wallet: { balance: 15000, escrowBalance: 8500 },
  },
  {
    name: 'Nafis Rahman',
    email: 'buyer2@trusttrade.bd',
    password: 'Demo@1234',
    role: 'buyer',
    phone: '01644444444',
    isVerified: true,
    wallet: { balance: 9500, escrowBalance: 2200 },
  },
];

const seedDemo = async () => {
  if (env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_SEED !== 'true') {
    console.error('🚨 Refusing to run demoSeeder in production (set ALLOW_DEMO_SEED=true only if intentional).');
    process.exit(1);
  }
  try {
    await mongoose.connect(env.MONGO_URI);
    console.log('✅ Connected to MongoDB:', env.MONGO_URI);

    // Ensure SystemSetting exists
    const existingSetting = await SystemSetting.findOne();
    if (!existingSetting) {
      await SystemSetting.create({ platformFeePercent: 2.5 });
    }

    // 1. Seed Users (idempotent by email)
    const userMap = {};
    for (const u of DEMO_USERS) {
      let user = await User.findOne({ email: u.email.toLowerCase() });
      if (!user) {
        user = await User.create(u);
        console.log(`👤 Created ${u.role}: ${u.email}`);
      } else {
        console.log(`ℹ️  User already exists: ${u.email}`);
      }
      userMap[u.email] = user;
    }

    const seller1 = userMap['seller1@trusttrade.bd'];
    const seller2 = userMap['seller2@trusttrade.bd'];
    const buyer1 = userMap['buyer1@trusttrade.bd'];
    const buyer2 = userMap['buyer2@trusttrade.bd'];

    // 2. Seed Products (idempotent by title + seller)
    const DEMO_PRODUCTS = [
      {
        title: 'Keychron K2 Mechanical Keyboard (Hot-Swappable)',
        description: '75% layout wireless mechanical keyboard with Gateron Brown switches and RGB backlight. Gently used for 2 months, includes original box and keycap puller.',
        price: 5500,
        category: 'electronics',
        tags: ['keyboard', 'mechanical', 'wireless', 'keychron'],
        stock: 3,
        seller: seller1._id,
        hasSold: true,
        images: ['https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800&q=80'],
      },
      {
        title: 'Sony WH-1000XM4 Noise Cancelling Headphones',
        description: 'Industry-leading ANC wireless headphones in midnight black. Battery lasts 28+ hours, includes carrying case and 3.5mm cable.',
        price: 18500,
        category: 'electronics',
        tags: ['sony', 'headphones', 'anc', 'audio'],
        stock: 2,
        seller: seller1._id,
        hasSold: true,
        images: ['https://images.unsplash.com/photo-1618366712010-f4ae9c647dcb?w=800&q=80'],
      },
      {
        title: 'Logitech MX Master 3S Wireless Mouse',
        description: 'Quiet clicks, 8000 DPI sensor, MagSpeed electromagnetic scroll wheel. Ideal for software engineers and designers.',
        price: 8500,
        category: 'electronics',
        tags: ['mouse', 'logitech', 'ergonomic'],
        stock: 4,
        seller: seller1._id,
        images: ['https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=800&q=80'],
      },
      {
        title: 'Introduction to Algorithms (CLRS 4th Edition)',
        description: 'Hardcover edition in crisp condition, zero highlighting or torn pages. Essential reference for CSE undergraduates.',
        price: 1200,
        category: 'books',
        tags: ['algorithms', 'cse', 'textbook', 'clrs'],
        stock: 6,
        seller: seller2._id,
        images: ['https://images.unsplash.com/photo-1532012197267-da84d127e765?w=800&q=80'],
      },
      {
        title: 'Minimalist Aluminum Laptop Riser Stand',
        description: 'Foldable anodized aluminum stand compatible with 11-17 inch laptops. Improves airflow and posture.',
        price: 1450,
        category: 'home',
        tags: ['laptop stand', 'desk', 'ergonomic'],
        stock: 10,
        seller: seller2._id,
        images: ['https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?w=800&q=80'],
      },
      {
        title: 'Adidas Ultraboost Running Shoes (EU 42)',
        description: 'Authentic running shoes, worn twice indoors. Clean sole and original insoles intact.',
        price: 4200,
        category: 'sports',
        tags: ['shoes', 'running', 'sports'],
        stock: 2,
        seller: seller2._id,
        images: ['https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80'],
      },
    ];

    const products = [];
    for (const p of DEMO_PRODUCTS) {
      let existing = await Product.findOne({ title: p.title, seller: p.seller });
      if (!existing) {
        existing = await Product.create(p);
        console.log(`📦 Created product: ${p.title}`);
      }
      products.push(existing);
    }

    // 3. Seed Orders & Escrow States (only if no orders exist yet)
    const existingOrdersCount = await Order.countDocuments();
    if (existingOrdersCount === 0) {
      const now = new Date();
      const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      // Order 1: RELEASED (completed + reviewed)
      const releasedOrder = await Order.create({
        buyer: buyer1._id,
        seller: seller1._id,
        items: [
          {
            product: products[0]._id,
            title: products[0].title,
            price: 5000,
            quantity: 1,
            image: products[0].images[0],
          },
        ],
        totalAmount: 5000,
        platformFee: 125,
        sellerReceives: 4875,
        escrowStatus: 'RELEASED',
        paymentMethod: 'wallet',
        paymentStatus: 'ESCROWED',
        trackingNumber: 'PATHAO-DEMO-1001',
        courierStatus: 'Delivered',
        shippingAddress: {
          fullName: buyer1.name,
          address: 'House 24, Road 9/A, Dhanmondi',
          city: 'Dhaka',
          district: 'Dhaka',
          postalCode: '1209',
          phone: buyer1.phone,
        },
        shippedAt: new Date(now.getTime() - 72 * 3600 * 1000),
        deliveredAt: new Date(now.getTime() - 24 * 3600 * 1000),
        releasedAt: new Date(now.getTime() - 12 * 3600 * 1000),
        isReviewed: true,
        escrowHistory: [
          { from: null, to: 'LOCKED', actor: buyer1._id, actorRole: 'buyer', note: 'Order placed via wallet.' },
          { from: 'LOCKED', to: 'SHIPPED', actor: seller1._id, actorRole: 'seller', note: 'Shipped via Pathao.' },
          { from: 'SHIPPED', to: 'DELIVERED', actor: null, actorRole: 'system', note: 'Pathao Webhook: Delivered.' },
          { from: 'DELIVERED', to: 'RELEASED', actor: buyer1._id, actorRole: 'buyer', note: 'Buyer confirmed delivery.' },
        ],
      });

      // Order 2: LOCKED (ready for seller to ship)
      await Order.create({
        buyer: buyer1._id,
        seller: seller1._id,
        items: [
          {
            product: products[2]._id,
            title: products[2].title,
            price: 8500,
            quantity: 1,
            image: products[2].images[0],
          },
        ],
        totalAmount: 8500,
        platformFee: 212.5,
        sellerReceives: 8287.5,
        escrowStatus: 'LOCKED',
        paymentMethod: 'wallet',
        paymentStatus: 'ESCROWED',
        shippingAddress: {
          fullName: buyer1.name,
          address: 'House 24, Road 9/A, Dhanmondi',
          city: 'Dhaka',
          district: 'Dhaka',
          postalCode: '1209',
          phone: buyer1.phone,
        },
        escrowHistory: [
          { from: null, to: 'LOCKED', actor: buyer1._id, actorRole: 'buyer', note: 'Order placed via wallet.' },
        ],
      });

      // Order 3: DELIVERED (within 24h inspection window — ready to confirm or dispute)
      await Order.create({
        buyer: buyer2._id,
        seller: seller2._id,
        items: [
          {
            product: products[3]._id,
            title: products[3].title,
            price: 1200,
            quantity: 1,
            image: products[3].images[0],
          },
        ],
        totalAmount: 1200,
        platformFee: 30,
        sellerReceives: 1170,
        escrowStatus: 'DELIVERED',
        paymentMethod: 'wallet',
        paymentStatus: 'ESCROWED',
        trackingNumber: 'PATHAO-DEMO-1003',
        courierStatus: 'Delivered',
        escrowReleaseDate: in24h,
        shippingAddress: {
          fullName: buyer2.name,
          address: 'Sector 7, Uttara',
          city: 'Dhaka',
          district: 'Dhaka',
          postalCode: '1230',
          phone: buyer2.phone,
        },
        shippedAt: new Date(now.getTime() - 24 * 3600 * 1000),
        deliveredAt: now,
        escrowHistory: [
          { from: null, to: 'LOCKED', actor: buyer2._id, actorRole: 'buyer', note: 'Order placed.' },
          { from: 'LOCKED', to: 'SHIPPED', actor: seller2._id, actorRole: 'seller', note: 'Dispatched via Pathao.' },
          { from: 'SHIPPED', to: 'DELIVERED', actor: null, actorRole: 'system', note: 'Pathao Webhook: Delivered.' },
        ],
      });

      // Order 4: ON_HOLD + Pending Dispute (ready for Admin Dispute Resolution demo)
      const disputedOrder = await Order.create({
        buyer: buyer2._id,
        seller: seller1._id,
        items: [
          {
            product: products[0]._id,
            title: products[0].title,
            price: 1000,
            quantity: 1,
            image: products[0].images[0],
          },
        ],
        totalAmount: 1000,
        platformFee: 25,
        sellerReceives: 975,
        escrowStatus: 'ON_HOLD',
        paymentMethod: 'wallet',
        paymentStatus: 'ESCROWED',
        trackingNumber: 'PATHAO-DEMO-1004',
        courierStatus: 'Delivered',
        disputeNote: 'Unboxing video shows wrong switch type.',
        shippingAddress: {
          fullName: buyer2.name,
          address: 'Sector 7, Uttara',
          city: 'Dhaka',
          district: 'Dhaka',
          postalCode: '1230',
          phone: buyer2.phone,
        },
        escrowHistory: [
          { from: null, to: 'LOCKED', actor: buyer2._id, actorRole: 'buyer', note: 'Order placed.' },
          { from: 'LOCKED', to: 'SHIPPED', actor: seller1._id, actorRole: 'seller', note: 'Shipped.' },
          { from: 'SHIPPED', to: 'DELIVERED', actor: null, actorRole: 'system', note: 'Delivered.' },
          { from: 'DELIVERED', to: 'ON_HOLD', actor: buyer2._id, actorRole: 'buyer', note: 'Buyer raised a dispute.' },
        ],
      });

      await Dispute.create({
        order: disputedOrder._id,
        buyer: buyer2._id,
        seller: seller1._id,
        status: 'Pending',
        reason: 'Received blue switches instead of advertised Gateron Brown switches.',
        unboxingVideoUrl: 'https://res.cloudinary.com/demo/video/upload/dog.mp4',
      });

      // Seed Transactions for wallet history
      await Transaction.create([
        {
          user: buyer1._id,
          type: 'DEPOSIT',
          amount: 20000,
          balanceBefore: 0,
          balanceAfter: 20000,
          description: 'Initial SSLCommerz wallet deposit (Demo)',
          initiatedBy: buyer1._id,
        },
        {
          user: buyer1._id,
          type: 'ORDER_LOCK',
          amount: 8500,
          balanceBefore: 23500,
          balanceAfter: 15000,
          order: releasedOrder._id,
          description: 'Escrow lock for demo order',
          initiatedBy: buyer1._id,
        },
        {
          user: seller1._id,
          type: 'ORDER_RELEASE',
          amount: 4875,
          balanceBefore: 0,
          balanceAfter: 4875,
          order: releasedOrder._id,
          description: `Payment received for order #${releasedOrder._id} (after 2.5% fee)`,
          initiatedBy: buyer1._id,
        },
        {
          user: seller1._id,
          type: 'FEE',
          amount: 125,
          balanceBefore: 4875,
          balanceAfter: 4875,
          order: releasedOrder._id,
          description: `Platform fee deducted for order #${releasedOrder._id}`,
          initiatedBy: buyer1._id,
        },
      ]);

      // Seed Review
      await Review.create({
        product: products[0]._id,
        reviewer: buyer1._id,
        seller: seller1._id,
        order: releasedOrder._id,
        rating: 5,
        comment: 'Genuine product, well packaged, and escrow release was smooth!',
        sellerReply: {
          comment: 'Thank you for shopping with Dhaka Gadget Hub!',
          repliedAt: now,
        },
      });

      // Seed Q&A
      await Question.create([
        {
          product: products[0]._id,
          seller: seller1._id,
          askedBy: buyer2._id,
          askerName: buyer2.name,
          question: 'Does this come with Mac keycaps as well?',
          answer: {
            text: 'Yes, both Windows and macOS keycaps are included in the box.',
            answeredAt: now,
          },
        },
        {
          product: products[1]._id,
          seller: seller1._id,
          askedBy: buyer1._id,
          askerName: buyer1.name,
          question: 'Is there any warranty left on the Sony headphones?',
        },
      ]);

      console.log('🛒 Seeded 4 demo orders, 1 pending dispute, transactions, review, and Q&A.');
    } else {
      console.log(`ℹ️  Orders collection already has ${existingOrdersCount} document(s); skipping order seed.`);
    }

    console.log('\n═══════════════════════════════════════════════════════');
    console.log('  TrustTrade BD — Demo Credentials');
    console.log('───────────────────────────────────────────────────────');
    console.log(`  Admin  : ${userMap[DEMO_USERS[0].email].email}  / ${DEMO_USERS[0].password}`);
    console.log('  Seller1: seller1@trusttrade.bd / Demo@1234');
    console.log('  Seller2: seller2@trusttrade.bd / Demo@1234');
    console.log('  Buyer1 : buyer1@trusttrade.bd  / Demo@1234  (Balance: ৳15,000)');
    console.log('  Buyer2 : buyer2@trusttrade.bd  / Demo@1234  (Balance: ৳9,500)');
    console.log('═══════════════════════════════════════════════════════\n');
  } catch (err) {
    console.error('❌ Demo seeder failed:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
};

seedDemo();
