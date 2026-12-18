import { create as createAxios, type AxiosError } from 'axios';
import { clearStoredToken, getStoredToken } from '../utils/tokenStorage';

const DEFAULT_PRODUCTION_API_URL = 'https://trusttradebd.vercel.app/api';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.trim() || DEFAULT_PRODUCTION_API_URL;

type UnauthorizedListener = () => void;
let unauthorizedListener: UnauthorizedListener | null = null;

export function setUnauthorizedListener(listener: UnauthorizedListener | null): void {
  unauthorizedListener = listener;
}

export interface ApiAxiosError extends AxiosError<{ message?: string; error?: string }> {
  friendlyMessage?: string;
}

export const apiClient = createAxios({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(
  async (config) => {
    const token = await getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error: ApiAxiosError) => {
    const status = error.response?.status;
    if (status === 401) {
      await clearStoredToken();
      unauthorizedListener?.();
    }

    const customMessage =
      error.response?.data?.message ||
      error.response?.data?.error ||
      (error.code === 'ECONNABORTED'
        ? 'Request timed out. Check your network and try again.'
        : error.message === 'Network Error'
          ? 'Unable to reach TrustTrade BD right now. Check your internet connection and try again.'
          : error.message) ||
      'An unexpected error occurred. Please try again.';

    error.friendlyMessage = customMessage;
    return Promise.reject(error);
  }
);

export default apiClient;
