import createDOMPurify from 'dompurify';
import { JSDOM } from 'jsdom';

const window = new JSDOM('').window;

/** Shared purifier for blog and comment HTML. StarterKit-compatible tags only. */
export const purify = createDOMPurify(window);

purify.addHook('afterSanitizeAttributes', (node) => {
  if (node instanceof window.Element && node.tagName === 'A') {
    node.setAttribute('rel', 'noopener noreferrer nofollow');
  }
});

const ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'em',
  's',
  'u',
  'h1',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'blockquote',
  'code',
  'pre',
  'hr',
  'a',
];

export const sanitizeHtml = (value: string): string =>
  purify.sanitize(value, {
    ALLOWED_TAGS,
    // No img tag is allowed, so only link attributes are needed.
    ALLOWED_ATTR: ['href', 'title'],
    FORBID_TAGS: [
      'svg',
      'style',
      'form',
      'iframe',
      'object',
      'embed',
      'script',
    ],
    FORBID_ATTR: ['style'],
    ALLOWED_URI_REGEXP: /^(?:https?:\/\/|mailto:|\/|#)/i,
  });
