import { apiClient } from './apiClient';
import type { Review } from '../types/models';

export const reviewApi = {
  checkEligibility: (orderId: string) =>
    apiClient.get<{ status: string; data: { eligible: boolean; reason?: string } }>(
      `/reviews/eligibility/${orderId}`
    ),

  create: (data: { orderId: string; rating: number; comment: string }) =>
    apiClient.post<{ status: string; data: { review: Review } }>('/reviews', data),

  getForProduct: (
    productId: string,
    params: { page?: number; limit?: number; sort?: string; stars?: string | number } = {}
  ) =>
    apiClient.get<{
      status: string;
      data: {
        reviews: Review[];
        ratingBreakdown?: Record<number, number>;
        pagination?: { page: number; pages: number; total: number; hasNext: boolean; hasPrev: boolean };
      };
    }>(`/reviews/product/${productId}`, { params }),

  getForSeller: (sellerId: string, params: { page?: number; limit?: number } = {}) =>
    apiClient.get<{ status: string; data: { reviews: Review[]; avgRating?: number } }>(
      `/reviews/seller/${sellerId}`,
      { params }
    ),

  reply: (reviewId: string, comment: string) =>
    apiClient.post<{ status: string; data: { review: Review } }>(
      `/reviews/${reviewId}/reply`,
      { comment }
    ),

  canReview: (productId: string) =>
    apiClient.get<{
      status: string;
      data: { canReview: boolean; orderId?: string; reason?: string };
    }>(`/reviews/can-review/${productId}`),

  getMyReviews: () =>
    apiClient.get<{ status: string; data: { reviews: Review[] } }>('/reviews/my-reviews'),
};
