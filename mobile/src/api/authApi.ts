import { apiClient } from './apiClient';
import type { User } from '../types/models';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: 'buyer' | 'seller';
  phone?: string;
  shopName?: string;
  shopDescription?: string;
}

export interface AuthResponse {
  status: string;
  token: string;
  data: {
    user: User;
  };
}

export const authApi = {
  login: (payload: LoginPayload) =>
    apiClient.post<AuthResponse>('/auth/login', payload),

  register: (payload: RegisterPayload) =>
    apiClient.post<{ status: string; message: string; data: { email: string } }>(
      '/auth/register',
      payload
    ),

  verifyEmail: (email: string, otp: string) =>
    apiClient.post<AuthResponse>('/auth/verify-email', { email, otp }),

  resendOtp: (email: string) =>
    apiClient.post<{ status: string; message: string }>('/auth/resend-otp', { email }),

  forgotPassword: (email: string) =>
    apiClient.post<{ status: string; message: string }>('/auth/forgot-password', { email }),

  resetPassword: (payload: { email: string; otp: string; newPassword: string }) =>
    apiClient.post<AuthResponse>('/auth/reset-password', payload),

  getMe: () =>
    apiClient.get<{ status: string; data: { user: User } }>('/auth/me'),

  updateProfile: (payload: {
    name?: string;
    phone?: string;
    address?: string;
    avatar?: string;
    shopName?: string;
    shopDescription?: string;
  }) =>
    apiClient.put<{ status: string; data: { user: User } }>('/auth/update-profile', payload),

  changePassword: (currentPassword: string, newPassword: string) =>
    apiClient.put<AuthResponse>('/auth/change-password', {
      currentPassword,
      newPassword,
    }),

  logout: () => apiClient.post<{ status: string; message: string }>('/auth/logout'),
};
