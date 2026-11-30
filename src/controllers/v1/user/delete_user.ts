import { logger } from '@/lib/winston';
import { audit } from '@/lib/audit';
import { deleteBlogsCascade } from '@/lib/blogCleanup';
import { revokeAllForUser } from '@/lib/tokenDenylist';
import User from '@/models/user';
import Blog from '@/models/blog';
import Comment from '@/models/comment';
import Like from '@/models/like';
import Token from '@/models/tokens';

import type { Request, Response } from 'express';

/** Remove the user's activity on blogs that survive account deletion. */
const cleanupUserInteractions = async (userId: string): Promise<void> => {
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

export const deleteUser = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userIdParam = req.params.userId;
    const userId = Array.isArray(userIdParam) ? userIdParam[0] : userIdParam;

    const blogs = await Blog.find({ author: userId })
      .select('banner.publicId')
      .lean()
      .exec();

    await deleteBlogsCascade(
      blogs.map((blog) => ({
        id: String(blog._id),
        publicId: blog.banner?.publicId,
      })),
    );

    await cleanupUserInteractions(userId);

    await User.deleteOne({ _id: userId });
    await Token.deleteMany({ userId });
    // Admin-initiated deletion must invalidate every access token of the user.
    revokeAllForUser(userId);
    audit('admin_deleted_user', {
      userId,
      adminId: String(req.userId),
    });
    logger.info('A user account deleted', {
      userId,
    });

    res.status(200).json({
      code: 'Success',
      message: 'User deleted successfully',
    });
  } catch (error) {
    logger.error(`Error in deleteUser: ${error}`);
    res.status(500).json({
      code: 'InternalServerError',
      message: 'An unexpected error occurred',
    });
  }
};
