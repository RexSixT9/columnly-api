import { randomUUID } from 'node:crypto';

import { logger } from '@/lib/winston';
import { audit } from '@/lib/audit';
import { setRefreshCookie } from '@/lib/cookies';
import { genUsername } from '@/utils';
import { generateAccessToken, generateRefreshToken } from '@/lib/jwt';
import hashToken from '@/lib/token_hash';

import User from '@/models/user';
import Token from '@/models/tokens';
import AdminInvite from '@/models/adminInvite';

import type { IUser } from '@/models/user';
import type { Request, Response } from 'express';

type UserData = Pick<IUser, 'email' | 'password' | 'role'> & {
  inviteToken?: string;
};

const registrationUnavailable = {
  code: 'RegistrationFailed',
  message: 'Unable to register with those details.',
};

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password, role, inviteToken } = req.body as UserData;

    if (!email || !password) {
      res.status(400).json({
        code: 'InvalidInput',
        message: 'Email and password are required',
      });
      return;
    }
    const emailNormalized = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: emailNormalized })
      .collation({ locale: 'en', strength: 2 })
      .lean()
      .exec();

    if (existingUser) {
      // Deliberately generic: do not disclose which emails are registered.
      res.status(409).json(registrationUnavailable);
      return;
    }

    const username = genUsername();

    // The deprecated `role` field can express intent but never grants
    // privilege on its own; only a valid, unconsumed invite can do that.
    const requestedAdmin = role === 'admin' || Boolean(inviteToken);
    let assignedRole: IUser['role'] = 'user';

    if (requestedAdmin) {
      const now = new Date();
      const invite =
        typeof inviteToken === 'string' && inviteToken.length > 0
          ? await AdminInvite.findOneAndUpdate(
              {
                email: emailNormalized,
                tokenHash: hashToken(inviteToken),
                expiresAt: { $gt: now },
                usedAt: { $exists: false },
              },
              { $set: { usedAt: now } },
            ).exec()
          : null;

      if (!invite) {
        audit('admin_registration_denied', { email: emailNormalized });
        res.status(403).json({
          code: 'Unauthorized',
          message: 'Unable to register with those details.',
        });
        return;
      }

      assignedRole = 'admin';
    }

    const newUser = new User({
      username,
      email: emailNormalized,
      password,
      role: assignedRole,
    });

    await newUser.save();

    const familyId = randomUUID();
    const accessToken = generateAccessToken(newUser._id);
    const refreshToken = generateRefreshToken(newUser._id, familyId);

    const token = new Token({
      userId: newUser._id,
      token: hashToken(refreshToken),
      familyId,
    });

    await token.save();
    setRefreshCookie(res, refreshToken);

    audit(
      'register',
      {
        userId: newUser._id.toString(),
        email: emailNormalized,
        role: assignedRole,
      },
      'info',
    );

    res.status(201).json({
      code: 'UserRegistered',
      data: {
        username,
        email: emailNormalized,
        role: assignedRole,
      },
      accessToken,
      message: 'User registered successfully',
    });
  } catch (err) {
    logger.error('Error in register controller:', err);
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal Server Error',
    });
  }
};
