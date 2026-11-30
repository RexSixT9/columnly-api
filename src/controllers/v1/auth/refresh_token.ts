import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';

import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '@/lib/jwt';
import hashToken from '@/lib/token_hash';
import { clearRefreshCookie, setRefreshCookie } from '@/lib/cookies';
import { audit } from '@/lib/audit';
import { logger } from '@/lib/winston';

import Token from '@/models/tokens';

import type { Request, Response } from 'express';

const refreshToken = async (req: Request, res: Response) => {
  const presentedToken = req.cookies?.refreshToken as string | undefined;
  if (!presentedToken) {
    res.status(401).json({
      code: 'AuthenticationError',
      message: 'Refresh token is required',
    });
    return;
  }

  try {
    const { userId, familyId } = verifyRefreshToken(presentedToken);

    const tokenHash = hashToken(presentedToken);
    const now = new Date();

    // Claim the token atomically. Only one concurrent request can mark it as
    // used, so a second presentation reliably indicates replay.
    const storedToken = await Token.findOneAndUpdate(
      { token: tokenHash, usedAt: { $exists: false } },
      { $set: { usedAt: now } },
      { new: false },
    ).exec();

    if (!storedToken) {
      const replayed = await Token.exists({
        token: tokenHash,
        usedAt: { $exists: true },
      });

      if (replayed) {
        // Reuse only compromises this token family, not unrelated sessions.
        await Token.deleteMany({ userId, familyId });
        audit('token_reuse_detected', { userId: String(userId) });
        res.status(401).json({
          code: 'TokenReuseDetected',
          message: 'Refresh token has already been used. Please log in again.',
        });
      } else {
        res.status(401).json({
          code: 'AuthenticationError',
          message: 'Invalid refresh token',
        });
      }
      clearRefreshCookie(res);
      return;
    }

    const activeFamilyId = storedToken.familyId ?? familyId;
    const accessToken = generateAccessToken(userId);
    const newRefreshToken = generateRefreshToken(userId, activeFamilyId);

    await Token.create({
      userId,
      token: hashToken(newRefreshToken),
      familyId: activeFamilyId,
    });
    setRefreshCookie(res, newRefreshToken);

    res.status(200).json({ accessToken });
  } catch (err) {
    if (err instanceof TokenExpiredError) {
      res.status(401).json({
        code: 'AuthenticationError',
        message: 'Refresh token expired, please login again',
      });
      return;
    }

    if (err instanceof JsonWebTokenError) {
      res.status(401).json({
        code: 'AuthenticationError',
        message: 'Invalid refresh token',
      });
      return;
    }

    logger.error('Error during refresh token', err);
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
  }
};

export default refreshToken;
