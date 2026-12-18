import AsyncStorage from '@react-native-async-storage/async-storage';

interface CachedEnvelope<T> {
  data: T;
  savedAt: number;
}

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Reads a cached JSON payload for stale-while-revalidate rendering.
 */
export async function readSwrCache<T>(
  key: string,
  maxAgeMs: number = DEFAULT_TTL_MS
): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedEnvelope<T>;
    if (!parsed || typeof parsed.savedAt !== 'number' || parsed.data === undefined) {
      return null;
    }
    if (Date.now() - parsed.savedAt > maxAgeMs) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

/**
 * Persists a JSON payload with timestamp for fast cold-start rendering.
 */
export async function writeSwrCache<T>(key: string, data: T): Promise<void> {
  try {
    const envelope: CachedEnvelope<T> = {
      data,
      savedAt: Date.now(),
    };
    await AsyncStorage.setItem(key, JSON.stringify(envelope));
  } catch {
    // Cache writes are best-effort and must never fail UI flows.
  }
}
