import axios from 'axios';

/**
 * Unified Axios client instance with central configuration,
 * automated authorization header injection, and global error handling.
 */
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 30000,
});

// ── Request Interceptor: Attach JWT ──────────────────────────────
const isAdminApiRequest = (config) => {
  if (config.headers?.['x-admin-auth'] === 'true') return true;
  if (config.url?.startsWith('/admin')) return true;
  if (
    config.url?.startsWith('/disputes') &&
    typeof window !== 'undefined' &&
    window.location.pathname.startsWith('/admin')
  ) {
    return true;
  }
  return false;
};

apiClient.interceptors.request.use(
  (config) => {
    const isAdminRoute = isAdminApiRequest(config);
    if (config.headers && 'x-admin-auth' in config.headers) {
      delete config.headers['x-admin-auth'];
    }
    config._isAdminRequest = isAdminRoute;

    const token = isAdminRoute
      ? localStorage.getItem('tt_admin_token')
      : localStorage.getItem('tt_token');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response Interceptor: Global 401 & Error Formatting ──────────
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const isUrlAdmin = Boolean(error.config?._isAdminRequest || error.config?.url?.startsWith('/admin'));

    if (status === 401) {
      if (isUrlAdmin) {
        localStorage.removeItem('tt_admin_token');
        if (window.location.pathname.startsWith('/admin') && window.location.pathname !== '/admin/login') {
          window.location.href = '/admin/login';
        }
      } else {
        localStorage.removeItem('tt_token');
      }
    }

    // Attach user-friendly parsed message
    const customMessage =
      error.response?.data?.message ||
      error.response?.data?.error ||
      error.message ||
      'An unexpected error occurred. Please try again.';

    error.friendlyMessage = customMessage;
    return Promise.reject(error);
  }
);

export default apiClient;
export { apiClient };
