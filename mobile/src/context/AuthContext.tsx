import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, setUnauthorizedListener, type ApiAxiosError, type RegisterPayload } from '../api';
import {
  clearCachedUser,
  clearStoredToken,
  getCachedUser,
  getStoredToken,
  setCachedUser,
  setStoredToken,
} from '../utils/tokenStorage';
import type { User } from '../types/models';

const ADMIN_MOBILE_ERROR =
  'Admin accounts must sign in through the TrustTrade BD web portal.';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<{ status: string; message: string; data: { email: string } }>;
  verifyEmail: (email: string, otp: string) => Promise<User>;
  resendOtp: (email: string) => Promise<{ status: string; message: string }>;
  logout: () => Promise<void>;
  updateUser: (patch: Partial<User>) => void;
  refreshUser: () => Promise<User>;
  applyAuthSession: (token: string, nextUser: User) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setUnauthorizedListener(() => {
      setUser(null);
    });
    return () => setUnauthorizedListener(null);
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      let hasHydratedUser = false;
      try {
        const [token, cachedUser] = await Promise.all([getStoredToken(), getCachedUser()]);
        if (!token) {
          await clearCachedUser();
          return;
        }

        if (cachedUser && cachedUser.role !== 'admin' && active) {
          setUser(cachedUser);
          hasHydratedUser = true;
          setLoading(false);
        }

        const { data } = await authApi.getMe();
        const latestToken = await getStoredToken();
        if (!latestToken || !active) return;

        const me = data.data.user;
        if (me.role === 'admin') {
          await clearStoredToken();
          if (active) setUser(null);
          return;
        }
        await setCachedUser(me);
        if (active) setUser(me);
      } catch (err) {
        const status = (err as ApiAxiosError | undefined)?.response?.status;
        if (status === 401 || status === 403) {
          await clearStoredToken();
          if (active) setUser(null);
        } else if (!hasHydratedUser && active) {
          // Keep stored token intact on transient network/cold-start errors.
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const applyAuthSession = useCallback(async (token: string, nextUser: User): Promise<User> => {
    if (nextUser.role === 'admin') {
      await clearStoredToken();
      throw new Error(ADMIN_MOBILE_ERROR);
    }
    await setStoredToken(token);
    await setCachedUser(nextUser);
    setUser(nextUser);
    return nextUser;
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<User> => {
      const { data } = await authApi.login({ email: email.trim(), password });
      return applyAuthSession(data.token, data.data.user);
    },
    [applyAuthSession]
  );

  const register = useCallback(async (payload: RegisterPayload) => {
    const { data } = await authApi.register(payload);
    return data;
  }, []);

  const verifyEmail = useCallback(
    async (email: string, otp: string): Promise<User> => {
      const { data } = await authApi.verifyEmail(email.trim(), otp.trim());
      return applyAuthSession(data.token, data.data.user);
    },
    [applyAuthSession]
  );

  const resendOtp = useCallback(async (email: string) => {
    const { data } = await authApi.resendOtp(email.trim());
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local credentials even if server call fails or session already expired.
    } finally {
      await clearStoredToken();
      setUser(null);
    }
  }, []);

  const updateUser = useCallback((patch: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      void setCachedUser(next);
      return next;
    });
  }, []);

  const refreshUser = useCallback(async (): Promise<User> => {
    const { data } = await authApi.getMe();
    const me = data.data.user;
    const latestToken = await getStoredToken();
    if (!latestToken) {
      throw new Error('Session signed out.');
    }
    if (me.role === 'admin') {
      await clearStoredToken();
      setUser(null);
      throw new Error(ADMIN_MOBILE_ERROR);
    }
    await setCachedUser(me);
    setUser(me);
    return me;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        verifyEmail,
        resendOtp,
        logout,
        updateUser,
        refreshUser,
        applyAuthSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
