import { logger } from '@/lib/winston';
import { audit } from '@/lib/audit';
import { clearRefreshCookie } from '@/lib/cookies';
import hashToken from '@/lib/token_hash';
import { verifyRefreshToken } from '@/lib/jwt';
import { revokeAccessToken } from '@/lib/tokenDenylist';
import Token from '@/models/tokens';

import type { Request, Response } from 'express';

const logout = async (req: Request, res: Response) => {
  try {
    const presentedToken = req.cookies?.refreshToken as string | undefined;

    if (presentedToken) {
      let payload;
      try {
        payload = verifyRefreshToken(presentedToken);
      } catch {
        clearRefreshCookie(res);
        res.status(401).json({
          code: 'AuthenticationError',
          message: 'Invalid refresh token',
        });
        return;
      }

      if (String(payload.userId) !== String(req.userId)) {
        clearRefreshCookie(res);
        res.status(401).json({
          code: 'AuthenticationError',
          message: 'Invalid refresh token',
        });
        return;
      }

      await Token.deleteOne({
        userId: req.userId,
        token: hashToken(presentedToken),
      });
    }

    const authHeader = req.headers.authorization;
    revokeAccessToken(
      authHeader?.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : undefined,
    );

    clearRefreshCookie(res);
    res.sendStatus(204);

    audit('logout', { userId: String(req.userId) }, 'info');
    logger.info('User logged out successfully', {
      userId: req.userId,
    });
  } catch (err) {
    logger.error('Error during logout', err);

    res.status(500).json({
      code: 'ServerError',
      message: 'An error occurred while logging out. Please try again later.',
    });
  }
};

export { logout };
