import User from '@/models/user';

import type { Request } from 'express';
import type { Types } from 'mongoose';

export type BlogStatus = 'draft' | 'published';
export type Viewer = { id: Types.ObjectId; role: 'admin' | 'user' } | null;
export type BlogFilter = { status?: BlogStatus };

/** Resolve the caller once per request, if a token was supplied. */
export const resolveViewer = async (req: Request): Promise<Viewer> => {
  if (!req.userId) return null;

  const user = await User.findById(req.userId).select('role').lean().exec();
  if (!user) return null;

  return {
    id: req.userId,
    role: user.role as 'admin' | 'user',
  };
};

/** Public callers and normal users only see published posts. Admins see all. */
export const visibleBlogQuery = (viewer: Viewer): BlogFilter =>
  viewer?.role === 'admin' ? {} : { status: 'published' };

export const parseBlogStatus = (value: unknown): BlogStatus | undefined =>
  value === 'draft' || value === 'published' ? value : undefined;

const toIdString = (value: unknown): string | undefined => {
  if (value === null || value === undefined) return undefined;

  if (typeof value === 'object' && '_id' in value) {
    return toIdString((value as { _id: unknown })._id);
  }

  return String(value);
};

export const isSameUser = (left: unknown, right: unknown): boolean => {
  const leftId = toIdString(left);
  const rightId = toIdString(right);

  return Boolean(leftId && rightId && leftId === rightId);
};

/** Drafts are private to their author and admins. */
export const canViewDraft = (
  viewer: Viewer,
  blog: { author: unknown },
): boolean =>
  Boolean(
    viewer && (viewer.role === 'admin' || isSameUser(viewer.id, blog.author)),
  );
