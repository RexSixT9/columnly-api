import { Types } from 'mongoose';
import { z } from 'zod';
import config from '@/config';

const cloudinaryUrlPattern =
  /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//;
const configuredCloudName =
  config.cloudinaryName ??
  (config as { cloudinaryCloudName?: string }).cloudinaryCloudName;

const bannerUrlSchema = configuredCloudName
  ? z
      .string()
      .url('Banner URL must be a valid URL')
      .refine(
        (url) => {
          try {
            const parsed = new URL(url);
            return (
              parsed.protocol === 'https:' &&
              parsed.hostname === 'res.cloudinary.com' &&
              parsed.pathname.startsWith(
                `/${configuredCloudName}/image/upload/`,
              )
            );
          } catch {
            return false;
          }
        },
        { message: 'Banner URL must be an HTTPS Cloudinary URL' },
      )
  : z
      .string()
      .url('Banner URL must be a valid URL')
      .regex(
        cloudinaryUrlPattern,
        'Banner URL must be an HTTPS Cloudinary URL',
      );

const bannerSchema = z
  .object({
    url: bannerUrlSchema,
    publicId: z
      .string()
      .regex(/^columnly_blogs\/[A-Za-z0-9_.\/-]+$/, 'Invalid banner public ID')
      .refine((id) => !id.includes('..'), {
        message: 'Invalid banner public ID',
      }),
    width: z
      .number()
      .int('Banner width must be an integer')
      .positive('Banner width must be a positive number'),
    height: z
      .number()
      .int('Banner height must be an integer')
      .positive('Banner height must be a positive number'),
  })
  .strict();

export const createBlogSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title is required')
    .max(180, 'Title must be less than 180 characters'),
  content: z.string().trim().min(1, 'Content is required'),
  status: z
    .enum(['draft', 'published'], {
      message: 'Status must be one of the value, draft or published',
    })
    .optional(),
  banner: bannerSchema,
});

export const blogIdParamSchema = z.object({
  blogId: z
    .string()
    .refine((val) => Types.ObjectId.isValid(val), {
      message: 'Invalid blog ID',
    })
    .transform((val) => new Types.ObjectId(val)),
});

export const updateBlogSchema = z
  .object({
    title: z.string().trim().min(1).max(180).optional(),
    content: z.string().trim().min(1).optional(),
    status: z.enum(['draft', 'published']).optional(),
    banner: bannerSchema.optional(),
  })
  .strict();

export type CreateBlogInput = z.infer<typeof createBlogSchema>;
export type UpdateBlogInput = z.infer<typeof updateBlogSchema>;
