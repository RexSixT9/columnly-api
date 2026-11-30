import { Router } from 'express';
import { body, query, param } from 'express-validator';
import multer from 'multer';

// middlewares
import { authenticate } from '@/middlewares/authenticate';
import { authorize } from '@/middlewares/authorize';
import { optionalAuthenticate } from '@/middlewares/optionalAuthenticate';
import uploadBlogBanner from '@/middlewares/uploadBlogBanner';
import { uploadLimiter } from '@/lib/rate_limit';
import validationErrorHandler from '@/middlewares/validationErrorHandler';
import { createBlogSchema, updateBlogSchema } from '@/validators/blog';

// controllers
import createBlog from '@/controllers/v1/blog/create_blog';
import getAllBlogs from '@/controllers/v1/blog/get_all_blogs';
import getBlogsByUserId from '@/controllers/v1/blog/get_blogs_by_user';
import getBlogsBySlug from '@/controllers/v1/blog/get_blogs_by_slug';
import updateBlog from '@/controllers/v1/blog/update_blog';
import deleteBlog from '@/controllers/v1/blog/delete_blog';
import { validationError } from '@/middlewares/validationError';

const upload = multer({
  limits: {
    fileSize: 2 * 1024 * 1024,
    files: 1,
    fields: 10,
  },
});

const router = Router();

router.get(
  '/',
  optionalAuthenticate,
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 to 50'),
  query('offset')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Page must be a positive integer'),
  query('status')
    .optional()
    .isIn(['draft', 'published'])
    .withMessage('Status must be draft or published'),
  validationError,
  getAllBlogs,
);

router.post(
  '/',
  authenticate,
  authorize(['admin']),
  uploadLimiter,
  // Check text before Multer whenever the parser already populated req.body
  // (JSON clients). Multipart fields only appear after Multer, so they are
  // checked again below, still before anything is sent to Cloudinary.
  body('title').optional().isString().notEmpty().isLength({ max: 180 }),
  body('content').optional().isString().notEmpty(),
  body('status')
    .optional()
    .isIn(['draft', 'published'])
    .withMessage('Status must be one of the value, draft or published'),
  validationError,
  upload.single('banner_image'),
  body('title').isString().notEmpty().isLength({ max: 180 }),
  body('content').isString().notEmpty(),
  body('status')
    .optional()
    .isIn(['draft', 'published'])
    .withMessage('Status must be one of the value, draft or published'),
  validationError,
  uploadBlogBanner('post'),
  validationErrorHandler(createBlogSchema),
  createBlog,
);

router.get(
  '/user/:userId',
  authenticate,
  param('userId').isMongoId().withMessage('Invalid user ID'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 to 50'),
  query('offset')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Page must be a positive integer'),
  validationError,
  getBlogsByUserId,
);

// router.get(
//   '/',
//   authenticate,
//   authorize(['admin', 'user']),
//   validationErrorHandler(blogQuerySchema),
//   getAllBlogs,
// );

// router.get(
//   '/user/:userId',
//   authenticate,
//   authorize(['admin', 'user']),
//   validationErrorHandler(userIdParamSchema, 'params'),
//   validationErrorHandler(blogQuerySchema),
//   getBlogsByUserId,
// );

router.get(
  '/:slug',
  optionalAuthenticate,
  param('slug').notEmpty().withMessage('Slug is required'),
  validationError,
  getBlogsBySlug,
);

// router.put(
//   '/:blogId',
//   authenticate,
//   authorize(['admin']),
//   validationErrorHandler(blogIdParamSchema, 'params'),
//   upload.single('banner_image'),
//   uploadBlogBanner('put'),
//   validationErrorHandler(updateBlogSchema),
//   updateBlog,
// );

router.put(
  '/:slug',
  authenticate,
  authorize(['admin']),
  uploadLimiter,
  // Same two-stage gate as create: JSON text is checked here, multipart text
  // is checked immediately after Multer, before any Cloudinary call.
  body('title')
    .optional()
    .isString()
    .notEmpty()
    .isLength({ max: 180 })
    .withMessage('Title must be between 1 and 180 characters'),
  body('content').optional().isString().notEmpty(),
  body('status')
    .optional()
    .isIn(['draft', 'published'])
    .withMessage('Status must be one of the value, draft or published'),
  validationError,
  upload.single('banner_image'),
  body('title')
    .optional()
    .isString()
    .notEmpty()
    .isLength({ max: 180 })
    .withMessage('Title must be between 1 and 180 characters'),
  body('content').optional().isString().notEmpty(),
  body('status')
    .optional()
    .isIn(['draft', 'published'])
    .withMessage('Status must be one of the value, draft or published'),
  validationError,
  uploadBlogBanner('put'),
  validationErrorHandler(updateBlogSchema),
  updateBlog,
);

router.delete(
  '/:blogId',
  authenticate,
  authorize(['admin']),
  param('blogId').isMongoId().withMessage('Invalid blog ID'),
  validationError,
  deleteBlog,
);

export default router;
