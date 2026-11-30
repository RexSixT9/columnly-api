'use strict';

// Vercel entry point. The TypeScript sources use `@/` path aliases that Vercel's
// builder does not resolve, so we import the compiled output produced by
// `npm run build` (tsc + tsc-alias). `src/app.ts` exports the Express app and
// connects to MongoDB lazily on each invocation.
//
// Initialization is wrapped so a failure to load the app (for example a missing
// environment variable or an unbundled native module) returns a readable error
// instead of an opaque FUNCTION_INVOCATION_FAILED page. Remove the `detail`
// field once the deployment is healthy if you do not want internals exposed.
let app;
let initError;

try {
  app = require('../dist/app.js').default;
} catch (err) {
  initError = err;
  console.error('[api/index] Application failed to initialize:', err);
}

module.exports = (req, res) => {
  if (initError) {
    res.statusCode = 500;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        code: 'FunctionInitializationFailed',
        message: 'The API failed to initialize.',
        detail: initError.message,
      }),
    );
    return;
  }

  return app(req, res);
};
