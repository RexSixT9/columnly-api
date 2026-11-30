'use strict';

// Vercel entry point. The TypeScript sources use `@/` path aliases that Vercel's
// builder does not resolve, so we import the compiled output produced by
// `npm run build` (tsc + tsc-alias). `src/app.ts` exports the Express app and
// connects to MongoDB lazily on each invocation.
const app = require('../dist/app.js').default;

module.exports = app;
