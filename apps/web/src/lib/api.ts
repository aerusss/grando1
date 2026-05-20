import axios, { type AxiosError, type AxiosInstance, type AxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/stores/auth.store';

const API_URL = import.meta.env.VITE_API_URL ?? '/api/v1';

export const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach access token to every request
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

// Refresh token flow — single in-flight refresh promise to avoid stampedes
let refreshPromise: Promise<string | null> | null = null;

async function tryRefresh(): Promise<string | null> {
  const store = useAuthStore.getState();
  if (!store.refreshToken) return null;
  try {
    const resp = await axios.post(`${API_URL}/auth/refresh`, {
      refreshToken: store.refreshToken,
    });
    const data = resp.data?.data;
    if (!data?.accessToken) {
      store.clear();
      return null;
    }
    store.setSession({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      user: data.user,
      tenant: data.tenant,
    });
    return data.accessToken;
  } catch {
    store.clear();
    return null;
  }
}

api.interceptors.response.use(
  (resp) => resp,
  async (error: AxiosError) => {
    const original = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;

    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true;
      refreshPromise ??= tryRefresh().finally(() => {
        refreshPromise = null;
      });
      const newToken = await refreshPromise;
      if (newToken) {
        original.headers = { ...original.headers, Authorization: `Bearer ${newToken}` };
        return api.request(original);
      }
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  },
);

export interface ApiEnvelope<T> {
  data: T;
  message?: string;
  meta?: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export async function apiGet<T>(url: string, config?: AxiosRequestConfig): Promise<ApiEnvelope<T>> {
  const r = await api.get<ApiEnvelope<T>>(url, config);
  return r.data;
}

export async function apiPost<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<ApiEnvelope<T>> {
  const r = await api.post<ApiEnvelope<T>>(url, body, config);
  return r.data;
}

export async function apiPut<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<ApiEnvelope<T>> {
  const r = await api.put<ApiEnvelope<T>>(url, body, config);
  return r.data;
}

export async function apiDelete<T>(url: string, config?: AxiosRequestConfig): Promise<ApiEnvelope<T>> {
  const r = await api.delete<ApiEnvelope<T>>(url, config);
  return r.data;
}

/** Download a binary response (CSV, etc.) with the same auth interceptors. */
export async function apiDownload(
  url: string,
  filename: string,
  config?: AxiosRequestConfig,
): Promise<void> {
  const r = await api.get(url, { ...config, responseType: 'blob' });
  const blob = new Blob([r.data], {
    type: (r.headers['content-type'] as string | undefined) ?? 'application/octet-stream',
  });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(href);
}
