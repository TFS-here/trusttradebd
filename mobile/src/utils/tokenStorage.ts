import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import type { User } from '../types/models';

const TOKEN_KEY = 'tt_token';
const FALLBACK_TOKEN_KEY = 'tt_token_fallback';
const USER_CACHE_KEY = 'tt_user_cache';

let cachedToken: string | null | undefined;

async function readFallbackStorage(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  }
  return AsyncStorage.getItem(key);
}

async function writeFallbackStorage(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
    return;
  }
  await AsyncStorage.setItem(key, value);
}

async function removeFallbackStorage(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    return;
  }
  await AsyncStorage.removeItem(key);
}

/**
 * Reads the persisted JWT token from hardware-backed SecureStore on native platforms,
 * falling back to AsyncStorage if SecureStore is unavailable on a device.
 */
export async function getStoredToken(): Promise<string | null> {
  if (cachedToken) return cachedToken;
  try {
    if (Platform.OS === 'web') {
      cachedToken = await readFallbackStorage(TOKEN_KEY);
      return cachedToken;
    }

    let stored: string | null = null;
    try {
      stored = await SecureStore.getItemAsync(TOKEN_KEY);
    } catch {
      stored = null;
    }

    if (!stored) {
      stored = await readFallbackStorage(FALLBACK_TOKEN_KEY);
    }

    cachedToken = stored || null;
  } catch {
    cachedToken = null;
  }
  return cachedToken;
}

export async function setStoredToken(token: string): Promise<void> {
  cachedToken = token;
  if (Platform.OS === 'web') {
    await writeFallbackStorage(TOKEN_KEY, token);
    return;
  }

  let persistedToSecureStore = false;
  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    const verified = await SecureStore.getItemAsync(TOKEN_KEY);
    persistedToSecureStore = verified === token;
  } catch {
    persistedToSecureStore = false;
  }

  if (persistedToSecureStore) {
    await removeFallbackStorage(FALLBACK_TOKEN_KEY).catch(() => {});
  } else {
    await writeFallbackStorage(FALLBACK_TOKEN_KEY, token);
  }
}

export async function getCachedUser(): Promise<User | null> {
  try {
    const raw = await readFallbackStorage(USER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as User;
    return parsed && typeof parsed._id === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

export async function setCachedUser(user: User): Promise<void> {
  try {
    await writeFallbackStorage(USER_CACHE_KEY, JSON.stringify(user));
  } catch {
    // Best-effort local profile cache.
  }
}

export async function clearCachedUser(): Promise<void> {
  try {
    await removeFallbackStorage(USER_CACHE_KEY);
  } catch {
    // Ignore cleanup errors.
  }
}

export async function clearStoredToken(): Promise<void> {
  cachedToken = null;
  if (Platform.OS === 'web') {
    await removeFallbackStorage(TOKEN_KEY).catch(() => {});
    await clearCachedUser();
    return;
  }
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // Ignore missing entry errors on cleanup.
  }
  await removeFallbackStorage(FALLBACK_TOKEN_KEY).catch(() => {});
  await clearCachedUser();
}
