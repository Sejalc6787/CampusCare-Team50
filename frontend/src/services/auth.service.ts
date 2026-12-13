import type { AuthUser, LoginResponse } from '@/types';
import { apiFetch, setAccessToken } from './api';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  studentNumber: string;
  phone?: string;
}

export const authService = {
  async login(payload: LoginPayload): Promise<LoginResponse> {
    const data = await apiFetch<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuth: true,
      skipRefreshRetry: true,
    });
    setAccessToken(data.accessToken);
    return data;
  },

  async register(payload: RegisterPayload): Promise<{ user: AuthUser }> {
    return apiFetch<{ user: AuthUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuth: true,
      skipRefreshRetry: true,
    });
  },

  async refresh(): Promise<LoginResponse> {
    const data = await apiFetch<LoginResponse>('/auth/refresh', {
      method: 'POST',
      skipAuth: true,
      skipRefreshRetry: true,
    });
    setAccessToken(data.accessToken);
    return data;
  },

  async logout(): Promise<void> {
    try {
      await apiFetch<{ loggedOut: boolean }>('/auth/logout', {
        method: 'POST',
        skipRefreshRetry: true,
      });
    } finally {
      setAccessToken(null);
    }
  },

  async me(): Promise<AuthUser> {
    return apiFetch<AuthUser>('/auth/me');
  },
};
