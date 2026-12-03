import * as Crypto from 'expo-crypto';

/**
 * Globally unique record ID created on the device. Because the same ID is used
 * as the Firestore document ID, re-sending a record is idempotent: it can only
 * ever create/overwrite that one document, never a duplicate.
 */
export function newId(): string {
  return Crypto.randomUUID();
}
