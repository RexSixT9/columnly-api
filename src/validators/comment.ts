import { Types } from 'mongoose';
import { z } from 'zod';

export const createCommentSchema = z
  .object({
    content: z
      .string()
      .trim()
      .min(1, 'Content is required')
      .max(1000, 'Content must be less than 1000 characters'),
  })
  .strict();

export const commentIdParamSchema = z.object({
  commentId: z
    .string()
    .refine((val) => Types.ObjectId.isValid(val), {
      message: 'Invalid comment ID',
    })
    .transform((val) => new Types.ObjectId(val)),
});

export type CommentIdParam = z.infer<typeof commentIdParamSchema>;
