import { randomBytes } from 'node:crypto';

import { connectToDatabase, disconnectFromDatabase } from '@/lib/mongoose';
import { hashToken } from '@/lib/token_hash';
import AdminInvite from '@/models/adminInvite';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const main = async (): Promise<void> => {
  const email = process.argv[2]?.trim().toLowerCase();

  if (!email || !EMAIL_PATTERN.test(email)) {
    throw new Error('Usage: npm run create:admin-invite -- <email>');
  }

  await connectToDatabase();
  try {
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + SEVEN_DAYS_MS);

    await AdminInvite.create({
      email,
      tokenHash: hashToken(token),
      expiresAt,
    });

    // The plaintext token is printed exactly once; only its digest is stored.
    console.log(`Admin invite created for ${email}`);
    console.log(`Expires at: ${expiresAt.toISOString()}`);
    console.log(`Invite token (shown once): ${token}`);
    console.log('Use it as inviteToken when registering the admin account.');
  } finally {
    await disconnectFromDatabase();
  }
};

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
