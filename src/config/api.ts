import AsyncStorage from '@react-native-async-storage/async-storage';

export const DEFAULT_API_BASE_URL = 'https://erp.hindustanimpex.org/api';
export const API_URL_STORAGE_KEY = 'erp_api_base_url';

let currentApiBaseUrl = DEFAULT_API_BASE_URL;

export function normalizeApiBaseUrl(raw: string): string {
  const trimmed = String(raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_API_BASE_URL;
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

export function getApiBaseUrl(): string {
  return currentApiBaseUrl;
}

export function getServerRootUrl(): string {
  return currentApiBaseUrl.replace(/\/api\/?$/, '');
}

export async function initApiBaseUrl(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(API_URL_STORAGE_KEY);
    if (saved) {
      currentApiBaseUrl = normalizeApiBaseUrl(saved);
    }
  } catch {
    currentApiBaseUrl = DEFAULT_API_BASE_URL;
  }
  return currentApiBaseUrl;
}

export async function setApiBaseUrl(rawUrl: string): Promise<string> {
  const normalized = normalizeApiBaseUrl(rawUrl);
  currentApiBaseUrl = normalized;
  await AsyncStorage.setItem(API_URL_STORAGE_KEY, normalized);
  return normalized;
}
