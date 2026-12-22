import { ShoppingBag } from 'lucide-react';
import { Suspense, lazy, useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, Link } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { FeedbackProvider } from './context/FeedbackContext';
import {
  ProtectedRoute,
  RoleRoute,
  AdminRoute,
  GuestRoute,
} from './components/routes/RouteGuards';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import AdminLayout from './components/layout/AdminLayout';
import Button from './components/ui/Button';
import { CourierStatusBadge, EscrowStatusBadge } from './components/ui/Badge';
import { orderApi } from './api/orderApi';

// ── Lazy-loaded pages ─────────────────────────────────────────────
// Auth
const LoginPage    = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));

// Buyer
const HomePage       = lazy(() => import('./pages/buyer/HomePage'));
const ProductDetail  = lazy(() => import('./pages/buyer/ProductDetail'));
const OrderDetail    = lazy(() => import('./pages/buyer/OrderDetail'));
const WalletPanel    = lazy(() => import('./pages/buyer/WalletPanel'));
const PlaceOrderPage = lazy(() => import('./pages/buyer/PlaceOrderPage'));
const ProfilePage    = lazy(() => import('./pages/buyer/ProfilePage'));
const PaymentStatusPage = lazy(() => import('./pages/buyer/PaymentStatusPage'));

// Seller
const SellerProducts    = lazy(() => import('./pages/seller/SellerProducts'));
const SellerAnalytics   = lazy(() => import('./pages/seller/SellerAnalytics'));
const SellerOrders      = lazy(() => import('./pages/seller/SellerOrders'));
const SellerReviewsPage  = lazy(() => import('./pages/seller/SellerReviewsPage'));
const CreateProductPage  = lazy(() => import('./pages/seller/CreateProductPage'));
const EditProductPage    = lazy(() => import('./pages/seller/EditProductPage'));

// Admin
const AdminLogin     = lazy(() => import('./pages/admin/AdminLogin'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminUsers     = lazy(() => import('./pages/admin/AdminUsers'));
const AdminSellerProducts = lazy(() => import('./pages/admin/AdminSellerProducts'));
const AdminUserDetails = lazy(() => import('./pages/admin/AdminUserDetails'));
const AdminOrders    = lazy(() => import('./pages/admin/AdminOrders'));
const AdminDisputes  = lazy(() => import('./pages/admin/AdminDisputes'));
const AdminSimulator = lazy(() => import('./pages/admin/AdminSimulator'));
const AdminSettings  = lazy(() => import('./pages/admin/AdminSettings'));

// ── Page transition ───────────────────────────────────────────────
const PageTransition = ({ children }) => {
  const location = useLocation();
  return <div key={location.pathname}>{children}</div>;
};

// ── Loading fallback ──────────────────────────────────────────────
const PageLoader = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="w-7 h-7 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
  </div>
);

// ── Main layout ───────────────────────────────────────────────────
const MainLayout = ({ children }) => (
  <div className="min-h-screen flex flex-col">
    <Navbar />
    <main className="flex-1">
      <PageTransition>{children}</PageTransition>
    </main>
    <Footer />
  </div>
);

// ── Buyer order list (Level 0 ledger list) ────────────────────────
const BuyerOrderList = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    orderApi
      .getAll({ limit: 20 })
      .then(({ data }) => setOrders(data.data.orders))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-[32px]/[1.2] font-semibold tracking-[-0.01em] text-ink-primary-light dark:text-ink-primary">
          My orders
        </h1>
        <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary mt-1">
          Escrow status and shipment history for your purchases
        </p>
      </div>

      {loading && (
        <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="py-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-sm bg-border-hairline-light dark:bg-border-hairline shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-36 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
                <div className="h-3 w-24 rounded-sm bg-border-hairline-light dark:bg-border-hairline" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && orders.length === 0 && (
        <div className="py-16 text-center border border-border-hairline-light dark:border-border-hairline rounded-md bg-surface-light dark:bg-surface space-y-4">
          <div className="w-10 h-10 rounded-md border border-border-light dark:border-border mx-auto flex items-center justify-center">
            <ShoppingBag
              aria-hidden="true"
              strokeWidth={1.5}
              className="w-5 h-5 text-ink-tertiary-light dark:text-ink-tertiary"
            />
          </div>
          <div>
            <p className="text-[15px] font-medium text-ink-primary-light dark:text-ink-primary">
              No orders placed yet
            </p>
            <p className="text-[13px] text-ink-secondary-light dark:text-ink-secondary mt-1">
              Browse escrow-protected products in the marketplace
            </p>
          </div>
          <Button as={Link} to="/" variant="secondary" size="sm">
            Browse marketplace
          </Button>
        </div>
      )}

      {!loading && orders.length > 0 && (
        <div className="divide-y divide-border-hairline-light dark:divide-border-hairline border-y border-border-hairline-light dark:border-border-hairline">
          {orders.map((order) => (
            <Link
              key={order._id}
              to={`/orders/${order._id}`}
              className="flex items-center gap-4 py-4 px-2 hover:bg-surface-light dark:hover:bg-surface transition-colors duration-150"
            >
              <img
                src={order.items[0]?.image || '/placeholder-product.jpg'}
                alt=""
                className="w-12 h-12 rounded-sm object-cover bg-canvas-light dark:bg-surface-raised border border-border-hairline-light dark:border-border-hairline shrink-0"
                onError={(e) => {
                  e.target.src = '/placeholder-product.jpg';
                }}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap mb-1">
                  <span className="font-mono tabular-nums text-[14px] font-semibold text-ink-primary-light dark:text-ink-primary">
                    #{order._id.slice(-8).toUpperCase()}
                  </span>
                  <EscrowStatusBadge status={order.escrowStatus} />
                  <CourierStatusBadge status={order.courierStatus} />
                </div>
                <div className="flex items-center gap-3 text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                  <span className="font-mono tabular-nums">
                    {order.items.length} item{order.items.length !== 1 ? 's' : ''}
                  </span>
                  <span className="font-mono tabular-nums">
                    {new Date(order.createdAt).toLocaleDateString('en-BD', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              </div>
              <p className="font-mono tabular-nums text-[15px] font-semibold text-ink-primary-light dark:text-ink-primary shrink-0">
                ৳{order.totalAmount.toLocaleString('en-BD')}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

// ── App ───────────────────────────────────────────────────────────
const App = () => (
  <BrowserRouter>
    <AuthProvider>
      <CartProvider>
      <FeedbackProvider>
      <Suspense fallback={<PageLoader />}>
        <Routes>

          {/* ── Guest only ────────────────────────────────────── */}
          <Route path="/login"    element={<GuestRoute><LoginPage /></GuestRoute>} />
          <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
          <Route path="/forgot-password" element={<GuestRoute><ForgotPasswordPage /></GuestRoute>} />
          <Route path="/reset-password" element={<GuestRoute><ResetPasswordPage /></GuestRoute>} />

          {/* ── Public browsing ───────────────────────────────── */}
          <Route path="/"             element={<MainLayout><HomePage /></MainLayout>} />
          <Route path="/products/:id" element={<MainLayout><ProductDetail /></MainLayout>} />

          {/* ── Shared authenticated ──────────────────────────── */}
          <Route path="/profile" element={
            <ProtectedRoute><MainLayout><ProfilePage /></MainLayout></ProtectedRoute>
          } />
          <Route path="/wallet" element={
            <ProtectedRoute><MainLayout><WalletPanel /></MainLayout></ProtectedRoute>
          } />
          <Route path="/payment/success" element={
            <ProtectedRoute><MainLayout><PaymentStatusPage /></MainLayout></ProtectedRoute>
          } />
          <Route path="/payment/failed" element={
            <ProtectedRoute><MainLayout><PaymentStatusPage /></MainLayout></ProtectedRoute>
          } />

          {/* ── Buyer ─────────────────────────────────────────── */}
          <Route path="/orders" element={
            <ProtectedRoute><MainLayout><BuyerOrderList /></MainLayout></ProtectedRoute>
          } />
          <Route path="/orders/:id" element={
            <ProtectedRoute><MainLayout><OrderDetail role="buyer" /></MainLayout></ProtectedRoute>
          } />
          <Route path="/checkout" element={
            <RoleRoute roles={['buyer']}>
              <MainLayout><PlaceOrderPage /></MainLayout>
            </RoleRoute>
          } />

          {/* ── Seller ────────────────────────────────────────── */}
          <Route path="/seller/dashboard" element={
            <RoleRoute roles={['seller']}><MainLayout><SellerAnalytics /></MainLayout></RoleRoute>
          } />
          <Route path="/seller/products"  element={
            <RoleRoute roles={['seller']}><MainLayout><SellerProducts /></MainLayout></RoleRoute>
          } />
          <Route path="/seller/products/new" element={
            <RoleRoute roles={['seller']}><MainLayout><CreateProductPage /></MainLayout></RoleRoute>
          } />
          <Route path="/seller/products/:id/edit" element={
            <RoleRoute roles={['seller']}><MainLayout><EditProductPage /></MainLayout></RoleRoute>
          } />
          <Route path="/seller/orders" element={
            <RoleRoute roles={['seller']}><MainLayout><SellerOrders /></MainLayout></RoleRoute>
          } />
          <Route path="/seller/orders/:id" element={
            <RoleRoute roles={['seller']}><MainLayout><OrderDetail role="seller" /></MainLayout></RoleRoute>
          } />
          <Route path="/seller/reviews" element={
            <RoleRoute roles={['seller']}><MainLayout><SellerReviewsPage /></MainLayout></RoleRoute>
          } />

          {/* ── Admin ─────────────────────────────────────────── */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="users/:id" element={<AdminUserDetails />} />
            <Route path="users/:id/products" element={<AdminSellerProducts />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route path="disputes" element={<AdminDisputes />} />
            <Route path="simulator" element={<AdminSimulator />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>

          {/* ── 404 ───────────────────────────────────────────── */}
          <Route path="*" element={
            <MainLayout>
              <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4 space-y-4">
                <p className="font-mono tabular-nums text-[44px]/[1.1] font-semibold text-ink-tertiary-light dark:text-ink-tertiary">
                  404
                </p>
                <h1 className="text-[24px]/[1.3] font-semibold text-ink-primary-light dark:text-ink-primary">
                  Page not found
                </h1>
                <p className="text-[15px]/[1.6] text-ink-secondary-light dark:text-ink-secondary">
                  This page does not exist or has been moved.
                </p>
                <Button as={Link} to="/" variant="primary" size="sm">
                  Back to home
                </Button>
              </div>
            </MainLayout>
          } />

        </Routes>
      </Suspense>
      </FeedbackProvider>
      </CartProvider>
    </AuthProvider>
  </BrowserRouter>
);

export default App;
