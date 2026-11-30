import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';

import { verifyAccessToken } from '@/lib/jwt';
import { isRevoked, isUserTokenRevoked } from '@/lib/tokenDenylist';
import { logger } from '@/lib/winston';

import type { NextFunction, Request, Response } from 'express';
import type { Types } from 'mongoose';

/**
 * Identifies a caller when a valid access token is supplied, without turning
 * public endpoints into authenticated ones. Missing, expired or invalid tokens
 * are treated as anonymous.
 */
export const optionalAuthenticate = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    next();
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }

  try {
    const payload = verifyAccessToken(token);

    if (
      isRevoked(payload.jti) ||
      isUserTokenRevoked(String(payload.userId), payload.iat)
    ) {
      throw new JsonWebTokenError('Access token has been revoked');
    }

    req.userId = payload.userId as unknown as Types.ObjectId;
    next();
  } catch (err) {
    if (err instanceof TokenExpiredError) {
      logger.debug('Ignored expired access token on public route');
    } else if (err instanceof JsonWebTokenError) {
      logger.debug('Ignored invalid access token on public route');
    } else {
      // Unexpected failures must not silently turn into anonymous access.
      next(err as Error);
      return;
    }
    next();
  }
};
