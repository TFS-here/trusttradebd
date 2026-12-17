import * as Crypto from 'expo-crypto';

/**
 * Generates a fresh UUIDv4 idempotency key for mutating escrow/payment requests.
 */
export function createIdempotencyKey(): string {
  return Crypto.randomUUID();
}
