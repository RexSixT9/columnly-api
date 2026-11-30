import { Router } from 'express';
import { query } from 'express-validator';

import { authenticate } from '@/middlewares/authenticate';
import { authorize } from '@/middlewares/authorize';
import { optionalAuthenticate } from '@/middlewares/optionalAuthenticate';
import validationErrorHandler from '@/middlewares/validationErrorHandler';
import { validationError } from '@/middlewares/validationError';
import { createComments } from '@/controllers/v1/comments/create_comment';
import { blogIdParamSchema } from '@/validators/blog';
import { getCommentsByBlog } from '@/controllers/v1/comments/get_comments_by_blog';
import { deleteComment } from '@/controllers/v1/comments/delete_comment';
import {
  commentIdParamSchema,
  createCommentSchema,
} from '@/validators/comment';
import getComments from '@/controllers/v1/comments/get_comments';

const router = Router();

router.post(
  '/blog/:blogId',
  authenticate,
  authorize(['admin', 'user']),
  validationErrorHandler(blogIdParamSchema, 'params'),
  validationErrorHandler(createCommentSchema),
  createComments,
);

router.get(
  '/',
  authenticate,
  authorize(['admin']),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 to 50'),
  query('offset')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Page must be a positive integer'),
  validationError,
  getComments,
);

router.get('/blog/:slug', optionalAuthenticate, getCommentsByBlog);

router.delete(
  '/:commentId',
  authenticate,
  authorize(['admin', 'user']),
  validationErrorHandler(commentIdParamSchema, 'params'),
  deleteComment,
);

export default router;
