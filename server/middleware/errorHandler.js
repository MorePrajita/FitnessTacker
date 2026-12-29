const { ZodError } = require("zod");
const multer = require("multer");
const config = require("../config");

class AppError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.originalUrl} not found` });
}

// Express 5 forwards rejected promises here automatically, so routes need no try/catch.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const errors = err.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    return res.status(400).json({ success: false, message: errors[0].message, errors });
  }
  if (err instanceof AppError) {
    return res.status(err.status).json({ success: false, message: err.message, code: err.code });
  }
  if (err instanceof multer.MulterError) {
    const message = err.code === "LIMIT_FILE_SIZE" ? "Image is too large (max 5 MB)" : "Invalid file upload";
    return res.status(err.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ success: false, message });
  }
  if (err.name === "CastError") {
    return res.status(400).json({ success: false, message: "Invalid id" });
  }
  if (err.code === 11000) {
    return res.status(409).json({ success: false, message: "That record already exists" });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Request body is not valid JSON" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ success: false, message: "Request body is too large" });
  }

  // Anything else is a bug: log the details, but never leak them to the client.
  if (!config.isTest) console.error(`[error] ${req.method} ${req.originalUrl}`, err);
  res.status(500).json({ success: false, message: "Something went wrong on our side. Please try again." });
}

module.exports = { AppError, notFound, errorHandler };
