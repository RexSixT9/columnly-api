import { sanitizeHtml } from '@/lib/sanitize';
import { logger } from '@/lib/winston';

import Blog, { IBlog } from '@/models/blog';
import User from '@/models/user';

import type { Request, Response } from 'express';

type UpdateBlogData = Partial<
  Pick<IBlog, 'title' | 'content' | 'banner' | 'status'>
>;

const updateBlog = async (req: Request, res: Response): Promise<void> => {
  try {
    const { title, content, banner, status } = req.body as UpdateBlogData;
    const userId = req.userId;
    const { slug } = req.params;

    const user = await User.findById(userId).select('role').exec();
    if (!user) {
      res.status(404).json({
        code: 'UserNotFound',
        message: 'User not found',
      });
      return;
    }

    const blog = await Blog.findOne({ slug }).select('-__v').exec();
    if (!blog) {
      res.status(404).json({
        code: 'BlogNotFound',
        message: 'Blog not found',
      });
      return;
    }

    const isAuthor =
      blog.author && typeof blog.author.equals === 'function'
        ? blog.author.equals(userId)
        : String(blog.author) === String(userId);

    if (!isAuthor && user.role !== 'admin') {
      logger.warn(
        `User ${userId} attempted to update blog ${slug} without permission`,
      );
      res.status(403).json({
        code: 'Forbidden',
        message: 'You do not have permission to update this blog',
      });
      return;
    }

    if (title) {
      blog.title = sanitizeHtml(title);
    }
    if (content) {
      blog.content = sanitizeHtml(content);
    }
    if (banner) blog.banner = banner;

    if (status) {
      const wasPublished = blog.status === 'published';
      blog.status = status;

      if (status === 'published' && !wasPublished) {
        blog.publishedAt = new Date();
      } else if (status === 'draft' && wasPublished) {
        blog.publishedAt = undefined;
      }
    }

    await blog.save();

    logger.info(`Blog ${slug} updated successfully by user ${userId}`);

    res.json({
      code: 'Success',
      message: 'Blog updated successfully',
      blog,
    });
  } catch (error) {
    logger.error('Failed to update blog', { error });
    res.status(500).json({
      code: 'InternalServerError',
      message: 'An unexpected error occurred while updating the blog',
    });
  }
};

export default updateBlog;
