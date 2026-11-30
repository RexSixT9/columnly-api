import { logger } from '@/lib/winston';
import { audit } from '@/lib/audit';
import { deleteBlogsCascade } from '@/lib/blogCleanup';
import { revokeAccessToken, revokeAllForUser } from '@/lib/tokenDenylist';
import User from '@/models/user';
import Blog from '@/models/blog';
import Comment from '@/models/comment';
import Like from '@/models/like';
import Token from '@/models/tokens';

import type { Types } from 'mongoose';
import type { Request, Response } from 'express';

/** Remove the user's activity on blogs that survive account deletion. */
const cleanupUserInteractions = async (
  userId: Types.ObjectId | string,
): Promise<void> => {
  const comments = await Comment.find({ user: userId })
    .select('blog')
    .lean()
    .exec();
  await Comment.deleteMany({ user: userId });

  const commentCounts = new Map<string, number>();
  for (const comment of comments) {
    const blogId = String(comment.blog);
    commentCounts.set(blogId, (commentCounts.get(blogId) ?? 0) + 1);
  }
  for (const [blogId, count] of commentCounts) {
    await Blog.updateOne({ _id: blogId }, { $inc: { commentsCount: -count } });
    await Blog.updateOne(
      { _id: blogId, commentsCount: { $lt: 0 } },
      { $set: { commentsCount: 0 } },
    );
  }

  const likes = await Like.find({ userId }).select('blogId').lean().exec();
  await Like.deleteMany({ userId });

  const likeCounts = new Map<string, number>();
  for (const like of likes) {
    const blogId = String(like.blogId);
    likeCounts.set(blogId, (likeCounts.get(blogId) ?? 0) + 1);
  }
  for (const [blogId, count] of likeCounts) {
    await Blog.updateOne({ _id: blogId }, { $inc: { likesCount: -count } });
    await Blog.updateOne(
      { _id: blogId, likesCount: { $lt: 0 } },
      { $set: { likesCount: 0 } },
    );
  }
};

export const deleteCurrentUser = async (req: Request, res: Response) => {
  try {
    const userId = req.userId;

    if (!userId) {
      res.status(401).json({
        code: 'AuthenticationError',
        message: 'Access token is required',
      });
      return;
    }

    const user = await User.findById(userId).exec();

    if (!user) {
      res.status(404).json({
        code: 'UserNotFoundError',
        message: 'User not found',
      });
      return;
    }
    const userBlogs = await Blog.find({ author: userId })
      .select('banner.publicId')
      .lean()
      .exec();

    await deleteBlogsCascade(
      userBlogs.map((blog) => ({
        id: String(blog._id),
        publicId: blog.banner?.publicId,
      })),
    );

    await cleanupUserInteractions(userId);

    await user.deleteOne({ _id: userId });
    await Token.deleteMany({ userId });

    const authHeader = req.headers.authorization;
    revokeAccessToken(
      authHeader?.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : undefined,
    );
    if (userId) revokeAllForUser(String(userId));

    audit('account_deleted', { userId: String(userId) }, 'info');
    logger.info('Current user deleted successfully', { userId });

    res.json({
      code: 'DeleteCurrentUserSuccess',
      message: 'Current user deleted successfully',
    });
  } catch (err) {
    logger.error('Delete current user error', {
      error: err instanceof Error ? err.message : err,
    });

    res.status(500).json({
      code: 'DeleteCurrentUserError',
      message: 'An error occurred while deleting the current user',
    });
  }
};
