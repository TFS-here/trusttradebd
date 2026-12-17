import { apiClient } from './apiClient';
import type { Question } from '../types/models';

export const qaApi = {
  getForProduct: (productId: string, params: { page?: number; limit?: number } = {}) =>
    apiClient.get<{
      status: string;
      data: {
        questions: Question[];
        pagination?: {
          page: number;
          pages: number;
          total: number;
          hasNext: boolean;
          hasPrev: boolean;
        };
      };
    }>(`/qa/product/${productId}`, { params }),

  ask: (productId: string, question: string) =>
    apiClient.post<{ status: string; data: { question: Question } }>(
      `/qa/product/${productId}`,
      { question }
    ),

  answer: (questionId: string, answer: string) =>
    apiClient.put<{ status: string; data: { question: Question } }>(
      `/qa/${questionId}/answer`,
      { answer }
    ),

  delete: (questionId: string) =>
    apiClient.delete<{ status: string; message: string }>(`/qa/${questionId}`),

  getPendingForSeller: () =>
    apiClient.get<{ status: string; data: { questions: Question[] } }>('/qa/seller/pending'),
};
