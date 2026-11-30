import config from '@/config';
import { logger } from '@/lib/winston';
import {
  parseBlogStatus,
  resolveViewer,
  visibleBlogQuery,
} from '@/lib/blogAccess';

import Blog from '@/models/blog';

import type { Request, Response } from 'express';

const getAllBlogs = async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || config.defaultResLimit;
    const offset =
      parseInt(req.query.offset as string) || config.defaultResOffset;

    const viewer = await resolveViewer(req);
    const requestedStatus = parseBlogStatus(req.query.status);
    const query =
      viewer?.role === 'admin' && requestedStatus
        ? { status: requestedStatus }
        : visibleBlogQuery(viewer);

    const total = await Blog.countDocuments(query);
    const blogs = await Blog.find(query)
      .select('-banner.publicId -__v')
      .populate('author', 'firstName lastName username')
      .limit(limit)
      .skip(offset)
      .sort({ publishedAt: -1, _id: -1 })
      .lean()
      .exec();

    res.status(200).json({
      limit,
      offset,
      total,
      blogs,
    });
  } catch (err) {
    logger.error('Error while fetching blogs', err);
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error while fetching blogs',
    });
  }
};

export default getAllBlogs;
