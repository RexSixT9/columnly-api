import sanitize from 'sanitize-html';

// StarterKit-compatible tags only. Anything else is discarded.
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

/**
 * Sanitizes blog and comment HTML.
 *
 * `sanitize-html` is a pure CommonJS string parser with no DOM dependency, so it
 * works under both the long-running server and Vercel's serverless runtime
 * (jsdom is not reliably loadable there).
 */
export const sanitizeHtml = (value: string): string =>
  sanitize(value, {
    allowedTags: ALLOWED_TAGS,
    // No img tag is allowed, so only link attributes are needed. `rel` is listed
    // because it is added by transformTags below and would otherwise be dropped.
    allowedAttributes: { a: ['href', 'title', 'rel'] },
    // Only http(s) and mailto links; relative links (starting with / or #) are
    // always allowed. `allowProtocolRelative: false` blocks `//host` links.
    allowedSchemes: ['http', 'https', 'mailto'],
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, rel: 'noopener noreferrer nofollow' },
      }),
    },
  });
