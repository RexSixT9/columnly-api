import { verifyAccessToken } from '@/lib/jwt';

// NOTE: this denylist is per-process. It is sufficient for a single API
// instance, but MUST be replaced by a shared store (e.g. Redis) for
// multi-instance / multi-region deployments, otherwise a revocation made on
// one instance is not visible to the others.
interface UserRevocation {
  cutoff: number;
  expiresAt: number;
}

const revokedJtis = new Map<string, number>();
const userRevocations = new Map<string, UserRevocation>();

// Cutoffs only need to outlive the longest possible access-token lifetime.
const USER_CUTOFF_TTL_MS = 24 * 60 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 60_000;

const toMilliseconds = (value: Date | number): number =>
  value instanceof Date ? value.getTime() : value;

/** Revoke a single access token by its jti until its natural expiry. */
export const revoke = (jti: string, expiresAt: Date | number): void => {
  revokedJtis.set(jti, toMilliseconds(expiresAt));
};

export const isRevoked = (jti: string): boolean => {
  const expiresAt = revokedJtis.get(jti);
  if (expiresAt === undefined) return false;

  if (expiresAt <= Date.now()) {
    revokedJtis.delete(jti);
    return false;
  }
  return true;
};

/** Revoke every access token issued to a user before the given timestamp. */
export const revokeAllForUser = (
  userId: string,
  at: Date | number = new Date(),
): void => {
  const cutoff = toMilliseconds(at);
  userRevocations.set(userId, {
    cutoff,
    expiresAt: cutoff + USER_CUTOFF_TTL_MS,
  });
};

export const isUserTokenRevoked = (
  userId: string,
  issuedAt?: number,
): boolean => {
  const revocation = userRevocations.get(userId);
  if (!revocation) return false;

  if (revocation.expiresAt <= Date.now()) {
    userRevocations.delete(userId);
    return false;
  }

  // JWT iat is in seconds; without one, fail closed for that user.
  return issuedAt === undefined || issuedAt * 1000 <= revocation.cutoff;
};

/** Best-effort revocation of the bearer token on the current request. */
export const revokeAccessToken = (token?: string): void => {
  if (!token) return;

  try {
    const payload = verifyAccessToken(token);
    revoke(payload.jti, payload.exp ? payload.exp * 1000 : Date.now() + 60_000);
  } catch {
    // An expired/invalid token cannot be used again anyway.
  }
};

// Periodic cleanup of expired entries; unref so it never keeps the process alive.
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [jti, expiresAt] of revokedJtis) {
    if (expiresAt <= now) revokedJtis.delete(jti);
  }
  for (const [userId, revocation] of userRevocations) {
    if (revocation.expiresAt <= now) userRevocations.delete(userId);
  }
}, CLEANUP_INTERVAL_MS);
cleanupTimer.unref();
