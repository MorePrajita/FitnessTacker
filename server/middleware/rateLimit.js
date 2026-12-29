const rateLimit = require("express-rate-limit");
const config = require("../config");

const skip = () => config.rateLimit.disabled;
const message = (text) => ({ success: false, message: text });

// Broad protection for the whole API (per IP).
const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: config.rateLimit.globalPerMinute,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip,
  message: message("Too many requests. Please slow down and try again shortly."),
});

// Much stricter on login/register to slow down password guessing.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.rateLimit.authPer15Min,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip,
  message: message("Too many login attempts. Please wait a few minutes and try again."),
});

// AI calls cost money / quota, so cap them per logged-in USER.
const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: config.rateLimit.aiPerHour,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip,
  keyGenerator: (req) => (req.user ? `user:${req.user.id}` : "anonymous"),
  validate: { keyGeneratorIpFallback: false },
  message: message("AI photo limit reached for this hour. You can still log food manually."),
});

module.exports = { globalLimiter, authLimiter, aiLimiter };
