/* global process */
// Never cached: a cached answer would report a build no longer being served.
// `process` is declared above because the linter is set up for the browser.
export default function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store, max-age=0');
  response.status(200).json({ build: process.env.VERCEL_GIT_COMMIT_SHA || 'dev' });
}
