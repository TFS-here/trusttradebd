import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import apiClient from '../../api/apiClient';
import { useAuth } from '../../context/AuthContext';

const Spinner = () => (
  <div className="min-h-screen bg-canvas-light dark:bg-canvas flex items-center justify-center">
    <div className="flex flex-col items-center gap-3">
      <div className="w-7 h-7 rounded-full border-2 border-border-light dark:border-border border-t-brand-500 animate-spin" />
      <p className="text-[13px] font-medium text-ink-secondary-light dark:text-ink-secondary">
        Loading session
      </p>
    </div>
  </div>
);

export const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  return children;
};

export const RoleRoute = ({ children, roles }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (!roles.includes(user.role)) {
    const roleHome = { buyer: '/', seller: '/seller/dashboard', admin: '/admin/dashboard' };
    return <Navigate to={roleHome[user.role] || '/'} replace />;
  }
  return children;
};

export const AdminRoute = ({ children }) => {
  const token = localStorage.getItem('tt_admin_token');
  const location = useLocation();
  const [status, setStatus] = useState(token ? 'checking' : 'unauthenticated');

  useEffect(() => {
    let active = true;
    if (!token) {
      setStatus('unauthenticated');
      return undefined;
    }

    setStatus('checking');
    apiClient
      .get('/auth/me', { headers: { 'x-admin-auth': 'true' } })
      .then(({ data }) => {
        if (!active) return;
        if (data?.data?.user?.role === 'admin') {
          setStatus('authorized');
        } else {
          localStorage.removeItem('tt_admin_token');
          setStatus('unauthenticated');
        }
      })
      .catch(() => {
        if (!active) return;
        localStorage.removeItem('tt_admin_token');
        setStatus('unauthenticated');
      });

    return () => {
      active = false;
    };
  }, [token]);

  if (status === 'checking') return <Spinner />;
  if (status !== 'authorized') {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }
  return children;
};

export const GuestRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (user) {
    const roleHome = { buyer: '/', seller: '/seller/dashboard', admin: '/admin/dashboard' };
    return <Navigate to={roleHome[user.role] || '/'} replace />;
  }
  return children;
};
