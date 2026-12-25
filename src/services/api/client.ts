import axios, { AxiosInstance } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_API_BASE_URL, getApiBaseUrl, getServerRootUrl } from '../../config/api';

export const TOKEN_STORAGE_KEY = 'erp_token';
export const USER_STORAGE_KEY = 'erp_user';

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

let cachedToken: string | null = null;

export function setMemoryToken(token: string | null) {
  cachedToken = token;
}

export function getMemoryToken(): string | null {
  return cachedToken;
}

export async function getStoredToken(): Promise<string | null> {
  if (cachedToken) return cachedToken;
  try {
    const token = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
    cachedToken = token;
    return token;
  } catch {
    return null;
  }
}

export function buildAuthenticatedUrl(apiRelativePath: string): string {
  const cleanPath = apiRelativePath.startsWith('/api')
    ? apiRelativePath
    : apiRelativePath.startsWith('/')
      ? `/api${apiRelativePath}`
      : `/api/${apiRelativePath}`;
  const root = getServerRootUrl();
  const sep = cleanPath.includes('?') ? '&' : '?';
  const token = cachedToken ? `${sep}token=${encodeURIComponent(cachedToken)}` : '';
  return `${root}${cleanPath}${token}`;
}

export function buildUploadUrl(uploadPath: string): string {
  if (!uploadPath) return '';
  if (/^https?:\/\//i.test(uploadPath)) return uploadPath;
  const root = getServerRootUrl();
  return `${root}${uploadPath.startsWith('/') ? uploadPath : `/${uploadPath}`}`;
}

const api: AxiosInstance = axios.create({
  baseURL: DEFAULT_API_BASE_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(async (config) => {
  config.baseURL = getApiBaseUrl();
  const token = await getStoredToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error?.response?.status === 401) {
      cachedToken = null;
      try {
        await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
        await AsyncStorage.removeItem(USER_STORAGE_KEY);
      } catch {
        // ignore storage cleanup errors
      }
      unauthorizedListeners.forEach((fn) => {
        try {
          fn();
        } catch {
          // ignore listener errors
        }
      });
    }
    return Promise.reject(error);
  },
);

export default api;
