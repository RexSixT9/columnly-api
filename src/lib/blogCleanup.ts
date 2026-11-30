import { v2 as cloudinary } from 'cloudinary';

import { logger } from '@/lib/winston';

import Blog from '@/models/blog';
import Comment from '@/models/comment';
import Like from '@/models/like';

export type BlogForCleanup = {
  id: string;
  publicId?: string;
};

/**
 * Remove blogs together with their dependent data: comments, likes on the
 * blogs themselves, and the banner images in Cloudinary. Image removal is
 * best-effort and logged so a transient Cloudinary failure never leaves a
 * deleted blog visible in the API.
 */
export const deleteBlogsCascade = async (
  blogs: BlogForCleanup[],
): Promise<void> => {
  if (blogs.length === 0) return;

  const blogIds = blogs.map(({ id }) => id);

  const deletedComments = await Comment.deleteMany({
    blog: { $in: blogIds },
  });
  await Like.deleteMany({ blogId: { $in: blogIds } });
  await Blog.deleteMany({ _id: { $in: blogIds } });

  await Promise.all(
    blogs.map(async ({ id, publicId }) => {
      if (!publicId) return;

      // Never let a stored or injected value delete an arbitrary Cloudinary
      // asset. Only banners created by this app may be destroyed.
      if (!publicId.startsWith('columnly_blogs/') || publicId.includes('..')) {
        logger.warn(
          'Skipping Cloudinary deletion for invalid banner public ID',
          {
            blogId: id,
            publicId,
          },
        );
        return;
      }

      try {
        await cloudinary.uploader.destroy(publicId, {
          resource_type: 'image',
        });
        logger.info('Blog banner deleted from Cloudinary', {
          blogId: id,
          publicId,
        });
      } catch (error) {
        logger.error('Failed to delete blog banner from Cloudinary', {
          blogId: id,
          publicId,
          error,
        });
      }
    }),
  );

  logger.info('Blog cascade cleanup complete', {
    blogIds,
    deletedComments: deletedComments.deletedCount,
  });
};
