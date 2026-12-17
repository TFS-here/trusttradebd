import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'tt_token';
let cachedToken: string | null | undefined;

/**
 * Reads the persisted JWT token using hardware-backed SecureStore on native platforms.
 */
export async function getStoredToken(): Promise<string | null> {
  if (cachedToken !== undefined) return cachedToken;
  try {
    if (Platform.OS === 'web') {
      cachedToken = typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
    } else {
      cachedToken = await SecureStore.getItemAsync(TOKEN_KEY);
    }
  } catch {
    cachedToken = null;
  }
  return cachedToken;
}

export async function setStoredToken(token: string): Promise<void> {
  cachedToken = token;
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') localStorage.setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearStoredToken(): Promise<void> {
  cachedToken = null;
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(TOKEN_KEY);
    return;
  }
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // Ignore missing entry errors on cleanup.
  }
}
