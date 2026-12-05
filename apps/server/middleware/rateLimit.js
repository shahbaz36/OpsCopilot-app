export const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 100,
  message = "Too many requests, please try again later.",
  keyGenerator = (req) => req.ip || "unknown",
} = {}) => {
  const hits = new Map();

  const limiter = (req, res, next) => {
    const now = Date.now();
    const key = String(keyGenerator(req) || "unknown");
    const entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (entry.count >= max) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfter));
      return res.status(429).json({
        success: false,
        status: "fail",
        message,
      });
    }

    entry.count += 1;
    return next();
  };

  limiter.reset = () => hits.clear();
  return limiter;
};

export const authRateLimiter = createRateLimiter({
  max: 30,
  message: "Too many authentication attempts. Please try again later.",
});

export const apiRateLimiter = createRateLimiter({
  max: 300,
  message: "API rate limit exceeded. Please slow down.",
});

export const aiActionRateLimiter = createRateLimiter({
  max: 30,
  keyGenerator: (req) =>
    `${req.user?._id || req.ip || "unknown"}:${req.workspaceId || "global"}`,
  message: "Too many AI workflow requests. Please wait before retrying.",
});
