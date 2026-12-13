import { clientEnv } from '@/lib/env';
import type {
  ApiErrorDetail,
  ApiErrorResponse,
  ApiSuccessResponse,
  HealthStatus,
  LoginResponse,
  ReadinessStatus,
} from '@/types';

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly requestId?: string;
  public readonly details?: ApiErrorDetail[];

  constructor(
    message: string,
    statusCode: number,
    code = 'API_ERROR',
    requestId?: string,
    details?: ApiErrorDetail[],
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.requestId = requestId;
    this.details = details;
  }
}

let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let onSessionExpired: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function registerSessionExpiredHandler(handler: (() => void) | null): void {
  onSessionExpired = handler;
}

async function performSilentRefresh(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${clientEnv.NEXT_PUBLIC_API_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!response.ok) {
        inMemoryAccessToken = null;
        return null;
      }
      const payload = (await response.json()) as ApiSuccessResponse<LoginResponse>;
      if (payload.success && payload.data?.accessToken) {
        inMemoryAccessToken = payload.data.accessToken;
        return payload.data.accessToken;
      }
      inMemoryAccessToken = null;
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export interface ApiFetchOptions extends RequestInit {
  skipAuth?: boolean;
  skipRefreshRetry?: boolean;
}

export function buildQueryString(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { skipAuth = false, skipRefreshRetry = false, headers: customHeaders, ...init } = options;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${clientEnv.NEXT_PUBLIC_API_URL}${normalizedPath}`;

  const headers = new Headers(customHeaders);
  if (!headers.has('Content-Type') && init.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (!skipAuth && inMemoryAccessToken) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }

  const response = await fetch(url, {
    ...init,
    credentials: 'include',
    headers,
  });

  if (
    response.status === 401 &&
    !skipAuth &&
    !skipRefreshRetry &&
    !normalizedPath.startsWith('/auth/login') &&
    !normalizedPath.startsWith('/auth/register') &&
    !normalizedPath.startsWith('/auth/refresh')
  ) {
    const refreshedToken = await performSilentRefresh();
    if (refreshedToken) {
      return apiFetch<T>(path, { ...options, skipRefreshRetry: true });
    }
    onSessionExpired?.();
  }

  let payload: ApiSuccessResponse<T> | ApiErrorResponse | null = null;
  try {
    payload = (await response.json()) as ApiSuccessResponse<T> | ApiErrorResponse;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload || !('success' in payload) || payload.success !== true) {
    const errObj = payload && 'error' in payload ? payload.error : undefined;
    throw new ApiClientError(
      errObj?.message ?? `Request failed with status ${response.status}`,
      response.status,
      errObj?.code ?? 'REQUEST_FAILED',
      errObj?.requestId,
      errObj?.details,
    );
  }

  return payload.data;
}

export async function fetchApiHealth(): Promise<HealthStatus> {
  return apiFetch<HealthStatus>('/health', {
    cache: 'no-store',
    skipAuth: true,
    skipRefreshRetry: true,
  });
}

export async function fetchApiReady(): Promise<ReadinessStatus> {
  return apiFetch<ReadinessStatus>('/ready', {
    cache: 'no-store',
    skipAuth: true,
    skipRefreshRetry: true,
  });
}

export function formatApiError(error: unknown, fallback = 'Something went wrong.'): string {
  if (error instanceof ApiClientError) {
    if (error.details && error.details.length > 0) {
      const first = error.details[0];
      const fieldPrefix = first.field || first.path ? `${first.field ?? first.path}: ` : '';
      return `${fieldPrefix}${first.message}`;
    }
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return fallback;
}
