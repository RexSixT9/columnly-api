import config from '@/config';

import type { Response } from 'express';

const refreshCookieOptions = {
  httpOnly: true,
  secure: config.nodeEnv === 'production',
  // The deployed web client and API are on different sites, so a Strict cookie
  // is withheld from the cross-site refresh request. None + Secure is required
  // there; Strict is still fine for same-site local development.
  sameSite:
    config.nodeEnv === 'production'
      ? ('none' as const)
      : ('strict' as const),
};

export const setRefreshCookie = (res: Response, token: string): void => {
  res.cookie('refreshToken', token, refreshCookieOptions);
};

export const clearRefreshCookie = (res: Response): void => {
  res.clearCookie('refreshToken', refreshCookieOptions);
};
