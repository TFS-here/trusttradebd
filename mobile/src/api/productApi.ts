import { apiClient } from './apiClient';
import type { PaginationMeta, Product } from '../types/models';

export interface ProductQueryParams {
  page?: number;
  limit?: number;
  category?: string;
  search?: string;
  sort?: string;
  inStock?: boolean | string;
  minPrice?: number;
  maxPrice?: number;
}

export interface ProductFormData {
  title: string;
  description: string;
  price: number;
  category: string;
  stock: number;
  images: string[];
  tags?: string[];
  isActive?: boolean;
}

export const productApi = {
  getAll: (params: ProductQueryParams = {}) =>
    apiClient.get<{
      status: string;
      data: { products: Product[]; pagination: PaginationMeta };
    }>('/products', { params }),

  getById: (id: string) =>
    apiClient.get<{
      status: string;
      data: { product: Product; related?: Product[] };
    }>(`/products/${id}`),

  getMyProducts: (params: ProductQueryParams = {}) =>
    apiClient.get<{
      status: string;
      data: { products: Product[]; pagination?: PaginationMeta };
    }>('/products/seller/my-products', { params }),

  create: (data: ProductFormData) =>
    apiClient.post<{ status: string; data: { product: Product } }>('/products', data),

  update: (id: string, data: Partial<ProductFormData>) =>
    apiClient.put<{ status: string; data: { product: Product } }>(`/products/${id}`, data),

  restock: (id: string, quantity: number) =>
    apiClient.patch<{ status: string; data: { product: Product } }>(
      `/products/${id}/restock`,
      { quantity }
    ),

  remove: (id: string) =>
    apiClient.delete<{ status: string; message: string }>(`/products/${id}`),

  uploadImage: (formData: FormData) =>
    apiClient.post<{ status: string; data: { url: string } }>('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  uploadVideo: (formData: FormData, onProgress?: (percent: number) => void) =>
    apiClient.post<{ status: string; data: { url: string } }>('/upload/video', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
      onUploadProgress: (evt) => {
        if (onProgress && evt.total) {
          onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    }),
};
