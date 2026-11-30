import { sanitizeHtml } from '@/lib/sanitize';
import { logger } from '@/lib/winston';

import Blog from '@/models/blog';

import type { Request, Response } from 'express';
import type { IBlog } from '@/models/blog';

type BlogData = Pick<IBlog, 'title' | 'content' | 'banner' | 'status'>;

const createBlog = async (req: Request, res: Response) => {
  try {
    const { title, content, banner, status } = req.body as BlogData;
    const userId = req.userId;

    const sanitizedTitle = sanitizeHtml(title);
    const sanitizedContent = sanitizeHtml(content);

    const newBlog = await Blog.create({
      title: sanitizedTitle,
      content: sanitizedContent,
      banner,
      status,
      publishedAt: status === 'published' ? new Date() : undefined,
      author: userId,
    });

    logger.info(`Blog created successfully with ID: ${newBlog._id}`);

    res.status(201).json({
      code: 'BlogCreated',
      message: 'Blog created successfully',
      blog: newBlog,
    });
  } catch (error) {
    logger.error(`Error in createBlog: ${error}`);
    res.status(500).json({
      code: 'InternalServerError',
      message: 'An unexpected error occurred while creating the blog',
    });
  }
};

export default createBlog;
