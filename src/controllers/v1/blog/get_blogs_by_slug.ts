import { logger } from '@/lib/winston';
import { canViewDraft, resolveViewer } from '@/lib/blogAccess';

import Blog from '@/models/blog';

import type { Request, Response } from 'express';

const getBlogBySlug = async (req: Request, res: Response) => {
  try {
    const slug = req.params.slug;

    const viewer = await resolveViewer(req);
    const blog = await Blog.findOne({ slug })
      .select('-banner.publicId -__v')
      .populate('author', 'username firstName lastName')
      .lean()
      .exec();

    if (!blog) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Blog not found',
      });
      return;
    }

    // Drafts are private to their author and admins. Return 404 so the
    // existence of an unpublished post is not exposed to other callers.
    if (blog.status === 'draft' && !canViewDraft(viewer, blog)) {
      logger.warn('Unauthorized draft access attempted', {
        userId: viewer?.id,
        blog: { slug: blog.slug, status: blog.status },
      });
      res.status(404).json({
        code: 'NotFound',
        message: 'Blog not found',
      });
      return;
    }

    res.status(200).json({
      blog,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });

    logger.error('Error while fetching blog by slug', err);
  }
};

export default getBlogBySlug;
