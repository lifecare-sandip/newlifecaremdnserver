import { AsyncLocalStorage } from 'node:async_hooks';

const upstreamTrackerStorage = new AsyncLocalStorage();

/**
 * Wraps each incoming Express request in an isolated async context so
 * upstream servlet calls can tag the HTTP response with X-Upstream-Touched: true.
 */
export const upstreamTrackerMiddleware = (req, res, next) => {
  upstreamTrackerStorage.run({ res, touched: false }, next);
};

/**
 * Marks the current HTTP request as having directly called the upstream AWS LIS server.
 * Used by the frontend 5-minute session inactivity timer to distinguish real AWS hits from cached/local responses.
 */
export const markUpstreamTouched = () => {
  const store = upstreamTrackerStorage.getStore();
  if (store && !store.touched && !store.res.headersSent) {
    store.touched = true;
    store.res.setHeader('X-Upstream-Touched', 'true');
  }
};
