'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { registerSessionExpiredHandler, setAccessToken } from '@/services/api';
import { authService, type LoginPayload, type RegisterPayload } from '@/services/auth.service';
import type { AuthUser, UserRole } from '@/types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (payload: LoginPayload, expectedRole?: UserRole) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    registerSessionExpiredHandler(() => {
      setAccessToken(null);
      setUser(null);
      router.replace('/login?expired=1');
    });
    return () => registerSessionExpiredHandler(null);
  }, [router]);

  useEffect(() => {
    let active = true;
    async function bootstrapSession() {
      try {
        const refreshed = await authService.refresh();
        if (active) {
          setUser(refreshed.user);
        }
      } catch {
        if (active) {
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    void bootstrapSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (payload: LoginPayload, expectedRole?: UserRole): Promise<AuthUser> => {
      const data = await authService.login(payload);
      if (expectedRole && data.user.role !== expectedRole) {
        await authService.logout();
        setUser(null);
        throw new Error(
          `ROLE_MISMATCH:${data.user.role}:${expectedRole}`,
        );
      }
      setUser(data.user);
      return data.user;
    },
    [],
  );

  const register = useCallback(async (payload: RegisterPayload): Promise<AuthUser> => {
    const res = await authService.register(payload);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    router.push('/login');
  }, [router]);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const me = await authService.me();
      setUser(me);
      return me;
    } catch {
      return null;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, login, register, logout, refreshUser }),
    [user, loading, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
