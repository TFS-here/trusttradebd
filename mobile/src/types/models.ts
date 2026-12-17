export type UserRole = 'buyer' | 'seller' | 'admin';

export interface UserWallet {
  balance: number;
  escrowBalance: number;
  availableBalance: number;
}

export interface SellerProfile {
  shopName?: string;
  shopDescription?: string;
  isVerified?: boolean;
  rating?: number;
  totalSales?: number;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  phone?: string;
  address?: string;
  isVerified?: boolean;
  isBanned?: boolean;
  wallet: UserWallet;
  sellerProfile?: SellerProfile;
  createdAt?: string;
}

export type EscrowState =
  | 'PENDING_PAYMENT'
  | 'LOCKED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'ON_HOLD'
  | 'RELEASED'
  | 'REFUNDED'
  | 'RETURNED'
  | 'EXPIRED';

export interface EscrowEvent {
  from?: EscrowState;
  to: EscrowState;
  actor?: string;
  actorRole?: 'buyer' | 'seller' | 'admin' | 'system';
  note?: string;
  timestamp: string;
}

export interface ProductSellerSummary {
  _id: string;
  name: string;
  avatar?: string;
  isVerified?: boolean;
  sellerProfile?: {
    shopName?: string;
    isVerified?: boolean;
    rating?: number;
    totalSales?: number;
  };
}

export interface Product {
  _id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  stock: number;
  images: string[];
  tags?: string[];
  seller: ProductSellerSummary | string;
  rating?: number;
  reviewCount?: number;
  isActive?: boolean;
  hasSold?: boolean;
  createdAt?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface ShippingAddress {
  fullName?: string;
  address: string;
  city: string;
  district?: string;
  postalCode?: string;
  phone: string;
}

export interface OrderItem {
  product: string | { _id: string; title: string; images?: string[]; price?: number };
  title: string;
  price: number;
  quantity: number;
  image?: string;
}

export interface CourierStatusEvent {
  status: string;
  note?: string;
  timestamp: string;
}

export interface Order {
  _id: string;
  orderNumber?: string;
  buyer: string | { _id: string; name: string; email?: string; phone?: string; avatar?: string };
  seller: string | ProductSellerSummary;
  items: OrderItem[];
  totalAmount: number;
  platformFee?: number;
  sellerReceives?: number;
  paymentMethod: 'wallet' | 'sslcommerz';
  paymentStatus?: 'PENDING' | 'ESCROWED' | 'FAILED';
  escrowStatus: EscrowState;
  escrowHistory?: EscrowEvent[];
  shippingAddress: ShippingAddress;
  trackingNumber?: string;
  courierStatus?: string;
  courierStatusHistory?: CourierStatusEvent[];
  shippedAt?: string;
  deliveredAt?: string;
  releasedAt?: string;
  refundedAt?: string;
  escrowReleaseDate?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Dispute {
  _id: string;
  order: string | Order;
  buyer: string | { _id: string; name: string; email?: string };
  seller: string | { _id: string; name: string };
  reason: string;
  unboxingVideoUrl: string;
  status: 'Pending' | 'Buyer_Won' | 'Seller_Won';
  adminNotes?: string;
  createdAt: string;
}

export interface ChatMessage {
  _id: string;
  order: string;
  sender: string | { _id: string; name: string; role: UserRole };
  text: string;
  attachmentUrl?: string;
  isRead?: boolean;
  createdAt: string;
}

export interface Review {
  _id: string;
  product: string | { _id: string; title: string; images?: string[] };
  reviewer?: { _id: string; name: string; avatar?: string };
  seller: string;
  order: string;
  rating: number;
  comment: string;
  sellerReply?: {
    comment: string;
    repliedAt: string;
  };
  createdAt: string;
}

export interface Question {
  _id: string;
  product: string | { _id: string; title: string };
  askedBy?: { _id: string; name: string } | string;
  askerName?: string;
  question: string;
  answer?: {
    text: string;
    answeredAt?: string;
  };
  createdAt: string;
}

export interface WalletTransaction {
  _id: string;
  type: 'DEPOSIT' | 'WITHDRAWAL' | 'ORDER_LOCK' | 'ORDER_RELEASE' | 'REFUND' | 'FEE';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  description: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REVERSED';
  order?: string;
  createdAt: string;
}
