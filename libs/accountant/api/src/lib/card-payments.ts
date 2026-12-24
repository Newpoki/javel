import { createHash, randomBytes } from 'node:crypto';

/** A new token for the phone to add the payments of a card, impossible to guess. */
export function createCardToken(): string {
  return randomBytes(32).toString('base64url');
}

/** What is kept of a token: enough to recognize it, not to use it. */
export function hashCardToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
