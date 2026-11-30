import uploadToCloudinary from '@/lib/cloudinary';
import { logger } from '@/lib/winston';

import Blog from '@/models/blog';
import { UploadApiErrorResponse } from 'cloudinary';

import type { Request, Response, NextFunction } from 'express';

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB
const BANNER_FOLDER = 'columnly_blogs/';

const hasSignature = (buffer: Buffer, signature: number[]): boolean =>
  buffer.length >= signature.length &&
  signature.every((byte, index) => buffer[index] === byte);

/** Check the declared type and the actual file header before any upload. */
const isAllowedBanner = (file: Express.Multer.File): boolean => {
  const { buffer, mimetype } = file;

  switch (mimetype) {
    case 'image/jpeg':
      return hasSignature(buffer, [0xff, 0xd8, 0xff]);
    case 'image/png':
      return hasSignature(
        buffer,
        [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      );
    case 'image/webp':
      return (
        hasSignature(buffer, [0x52, 0x49, 0x46, 0x46]) &&
        buffer.length >= 12 &&
        buffer.toString('ascii', 8, 12) === 'WEBP'
      );
    default:
      return false;
  }
};

const uploadBlogBanner = (method: 'post' | 'put') => {
  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (method === 'put' && !req.file) {
        return next();
      }

      if (!req.file) {
        res.status(400).json({
          code: 'BadRequest',
          message: 'Banner image is required',
        });
        return;
      }

      if (req.file.size > MAX_FILE_SIZE) {
        res.status(413).json({
          code: 'PayloadTooLarge',
          message: 'Banner image must be less than 2MB',
        });
        return;
      }

      if (!isAllowedBanner(req.file)) {
        res.status(400).json({
          code: 'InvalidBannerImage',
          message: 'Banner must be a JPEG, PNG or WebP image',
        });
        return;
      }

      let publicId: string | undefined;

      if (method === 'put') {
        const { blogId, slug } = req.params as {
          blogId?: string;
          slug?: string;
        };

        let blog: any = null;

        if (blogId) {
          blog = await Blog.findById(blogId).select('banner.publicId').exec();
        } else if (slug) {
          blog = await Blog.findOne({ slug }).select('banner.publicId').exec();
        }

        if (!blog) {
          res.status(404).json({
            code: 'NotFound',
            message: 'Blog not found',
          });
          return;
        }

        const existingPublicId = blog?.banner?.publicId;
        publicId =
          typeof existingPublicId === 'string' &&
          existingPublicId.startsWith(BANNER_FOLDER) &&
          !existingPublicId.includes('..')
            ? existingPublicId.slice(BANNER_FOLDER.length)
            : undefined;
      }

      const data = await uploadToCloudinary(req.file.buffer, publicId);

      if (!data) {
        logger.error('Failed to upload banner image', {
          blogId: method === 'put' ? req.params.blogId : 'new blog',
        });
        res.status(500).json({
          code: 'InternalServerError',
          message: 'Failed to upload banner image',
        });
        return;
      }

      const newBanner = {
        publicId: data.public_id,
        url: data.secure_url,
        width: data.width,
        height: data.height,
      };

      logger.info('Banner image uploaded successfully', {
        blogId: method === 'put' ? req.params.blogId : 'new blog',
        banner: newBanner,
      });

      req.body.banner = newBanner;

      next();
    } catch (err: UploadApiErrorResponse | any) {
      logger.error(`Error in uploadBlogBanner: ${err.message || err}`, {
        stack: err.stack,
      });
      res.status(500).json({
        code: 'InternalServerError',
        message: 'An unexpected error occurred',
      });
    }
  };
};

export default uploadBlogBanner;
