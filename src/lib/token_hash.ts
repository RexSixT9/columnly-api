import { createHash } from 'node:crypto';

// Tokens are stored as SHA-256 digests so a database read cannot be replayed
// directly against an authenticated endpoint. Also used for admin invites.
export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

export default hashToken;
