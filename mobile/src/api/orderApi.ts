import { apiClient } from './apiClient';
import { createIdempotencyKey } from '../utils/idempotency';
import type { Order, PaginationMeta, ShippingAddress, WalletTransaction } from '../types/models';

export interface PlaceOrderPayload {
  items: { productId: string; quantity: number }[];
  shippingAddress: ShippingAddress;
}

export const orderApi = {
  place: (data: PlaceOrderPayload, idempotencyKey = createIdempotencyKey()) =>
    apiClient.post<{ status: string; data: { order: Order } }>('/orders', data, {
      headers: { 'idempotency-key': idempotencyKey },
    }),

  createForPayment: (data: PlaceOrderPayload, idempotencyKey = createIdempotencyKey()) =>
    apiClient.post<{ status: string; data: { order: Order } }>(
      '/orders/create-for-payment',
      data,
      { headers: { 'idempotency-key': idempotencyKey } }
    ),

  getAll: (params: { page?: number; limit?: number; status?: string } = {}) =>
    apiClient.get<{
      status: string;
      data: { orders: Order[]; pagination?: PaginationMeta };
    }>('/orders', { params }),

  getSellerAnalytics: () =>
    apiClient.get<{ status: string; data: Record<string, unknown> }>('/orders/seller/analytics'),

  getById: (id: string) =>
    apiClient.get<{ status: string; data: { order: Order } }>(`/orders/${id}`),

  ship: (id: string, data: { trackingNumber?: string; courierProvider?: string }) =>
    apiClient.patch<{ status: string; data: { order: Order } }>(`/orders/${id}/ship`, data),

  confirmDelivery: (id: string, idempotencyKey = createIdempotencyKey()) =>
    apiClient.patch<{ status: string; data: { order: Order } }>(
      `/orders/${id}/confirm-delivery`,
      undefined,
      { headers: { 'idempotency-key': idempotencyKey } }
    ),

  cancel: (id: string, idempotencyKey = createIdempotencyKey()) =>
    apiClient.patch<{ status: string; data: { order: Order } }>(
      `/orders/${id}/cancel`,
      undefined,
      { headers: { 'idempotency-key': idempotencyKey } }
    ),

  downloadReceiptBytes: (id: string) =>
    apiClient.get<ArrayBuffer>(`/orders/${id}/receipt`, {
      responseType: 'arraybuffer',
    }),
};

export const paymentApi = {
  initiate: (orderId: string, idempotencyKey = createIdempotencyKey()) =>
    apiClient.post<{ status: string; data?: { GatewayPageURL?: string }; GatewayPageURL?: string }>(
      '/payment/initiate',
      { orderId },
      { headers: { 'idempotency-key': idempotencyKey } }
    ),
};

export const walletApi = {
  getBalance: () =>
    apiClient.get<{
      status: string;
      data: {
        wallet: { balance: number; escrowBalance: number; availableBalance: number };
      };
    }>('/wallet/balance'),

  deposit: (amount: number) =>
    apiClient.post<{
      status: string;
      data?: { GatewayPageURL?: string; wallet?: { balance: number } };
      GatewayPageURL?: string;
    }>('/wallet/deposit', { amount }),

  withdraw: (amount: number, idempotencyKey = createIdempotencyKey()) =>
    apiClient.post<{
      status: string;
      message?: string;
      data?: { wallet?: { balance: number; escrowBalance: number; availableBalance: number } };
    }>(
      '/wallet/withdraw',
      { amount },
      { headers: { 'idempotency-key': idempotencyKey } }
    ),

  getTransactions: (params: { page?: number; limit?: number; type?: string } = {}) =>
    apiClient.get<{
      status: string;
      data: { transactions: WalletTransaction[]; pagination?: PaginationMeta };
    }>('/wallet/transactions', { params }),
};

export const disputeApi = {
  submit: (payload: { orderId: string; reason: string; unboxingVideoUrl: string }) =>
    apiClient.post<{ status: string; message?: string }>('/disputes', payload),
};
