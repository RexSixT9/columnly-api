import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import config from '@/config';

import { Types } from 'mongoose';

const issuer = 'columnly-api';
const audience = 'columnly-web';

export interface AccessTokenPayload {
  userId: string;
  jti: string;
  iat?: number;
  exp?: number;
}

export interface RefreshTokenPayload {
  userId: string;
  familyId: string;
  jti: string;
  iat?: number;
  exp?: number;
}

export const generateAccessToken = (
  userId: Types.ObjectId | string,
): string => {
  const secret = config.jwtAccessSecret;
  if (!secret) {
    throw new Error('JWT access secret is not defined');
  }
  return jwt.sign({ userId }, secret, {
    algorithm: 'HS256',
    expiresIn: config.access_token_expiration,
    subject: 'accessApi',
    issuer,
    audience,
    jwtid: randomUUID(), // jti allows individual access tokens to be revoked
  });
};

export const generateRefreshToken = (
  userId: Types.ObjectId | string,
  familyId: string = randomUUID(),
): string => {
  const secret = config.jwtRefreshSecret;
  if (!secret) {
    throw new Error('JWT refresh secret is not defined');
  }
  return jwt.sign({ userId, familyId }, secret, {
    algorithm: 'HS256',
    expiresIn: config.refresh_token_expiration,
    subject: 'refreshApi',
    issuer,
    audience,
    jwtid: randomUUID(), // guarantees a distinct token on every rotation
  });
};

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  const secret = config.jwtAccessSecret;
  if (!secret) {
    throw new Error('JWT access secret is not defined');
  }
  return jwt.verify(token, secret, {
    algorithms: ['HS256'],
    subject: 'accessApi',
    issuer,
    audience,
  }) as AccessTokenPayload;
};

export const verifyRefreshToken = (token: string): RefreshTokenPayload => {
  const secret = config.jwtRefreshSecret;
  if (!secret) {
    throw new Error('JWT refresh secret is not defined');
  }
  return jwt.verify(token, secret, {
    algorithms: ['HS256'],
    subject: 'refreshApi',
    issuer,
    audience,
  }) as RefreshTokenPayload;
};
