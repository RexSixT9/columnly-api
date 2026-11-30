import { sanitizeHtml } from '@/lib/sanitize';
import { logger } from '@/lib/winston';

import Blog from '@/models/blog';
import Comment from '@/models/comment';

import type { Request, Response } from 'express';

type RequestBody = {
  content: string;
};
type RequestParams = {
  blogId: string;
};

export const createComments = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { blogId } = req.params as RequestParams;
  const { content } = req.body as RequestBody;
  const userId = req.userId;

  try {
    const blog = await Blog.findById(blogId)
      .select('_id commentsCount status')
      .exec();
    if (!blog || blog.status === 'draft') {
      res.status(404).json({
        code: 'BlogNotFound',
        message: 'Blog not found',
      });
      return;
    }

    const cleanContent = sanitizeHtml(content);

    const newComment = await Comment.create({
      blog: blogId,
      user: userId,
      content: cleanContent,
    });

    blog.commentsCount++;
    await blog.save();

    logger.info(`User ${userId} commented on blog ${blogId}`);

    res.status(201).json({
      code: 'CommentCreated',
      message: 'Comment created successfully',
      comment: newComment,
    });
  } catch (err) {
    logger.error(`Error in createComments: ${err}`);
    res.status(500).json({
      code: 'InternalServerError',
      message: 'An unexpected error occurred while creating the comment',
    });
  }
};
