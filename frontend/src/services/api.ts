import { clientEnv } from '@/lib/env';
import type { ApiErrorResponse, ApiSuccessResponse, HealthStatus } from '@/types';

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode: number, code = 'API_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${clientEnv.NEXT_PUBLIC_API_URL}${normalizedPath}`;

  const response = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const payload = (await response.json()) as ApiSuccessResponse<T> | ApiErrorResponse;

  if (!response.ok || !payload.success) {
    const errorMessage = !payload.success ? payload.error.message : 'Request failed';
    const errorCode = !payload.success ? payload.error.code : 'REQUEST_FAILED';
    throw new ApiClientError(errorMessage, response.status, errorCode);
  }

  return payload.data;
}

export async function fetchApiHealth(): Promise<HealthStatus> {
  return apiFetch<HealthStatus>('/health', { cache: 'no-store' });
}
