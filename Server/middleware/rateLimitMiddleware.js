const AppError = require("../utils/AppError");

/**
 * Small in-memory fixed-window rate limiter.
 *
 * This is intentionally dependency-free. It resets when the process restarts
 * and is not shared between multiple server instances. For a multi-instance
 * production deployment, replace it with a shared store (for example Redis).
 */
function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 10,
  message = "Too many requests. Please try again later.",
  keyGenerator = (request) => request.ip || "unknown",
} = {}) {
  const entries = new Map();

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of entries) {
      if (entry.resetAt <= now) entries.delete(key);
    }
  }, Math.min(windowMs, 60 * 1000));

  if (typeof cleanupTimer.unref === "function") {
    cleanupTimer.unref();
  }

  function middleware(request, response, next) {
    const now = Date.now();
    const key = keyGenerator(request);
    let entry = entries.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      entries.set(key, entry);
    }

    entry.count += 1;

    const remaining = Math.max(0, max - entry.count);
    response.set("RateLimit-Limit", String(max));
    response.set("RateLimit-Remaining", String(remaining));
    response.set("RateLimit-Reset", String(Math.ceil(entry.resetAt / 1000)));

    request.rateLimit = {
      reset: () => entries.delete(key),
    };

    if (entry.count > max) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((entry.resetAt - now) / 1000),
      );
      response.set("Retry-After", String(retryAfterSeconds));
      return next(new AppError(message, 429));
    }

    return next();
  }

  middleware.resetAll = () => entries.clear();

  return middleware;
}

module.exports = { createRateLimiter };
