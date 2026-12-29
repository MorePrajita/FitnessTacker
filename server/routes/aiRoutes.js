const express = require("express");
const multer = require("multer");
const { auth } = require("../middleware/auth");
const { aiLimiter } = require("../middleware/rateLimit");
const { AppError } = require("../middleware/errorHandler");
const foodVision = require("../services/foodVision");

const router = express.Router();
router.use(auth);

// Images are kept in memory (never written to disk) and capped at 5 MB.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

// The frontend asks this first, so it can hide the AI button when no API key is set.
router.get("/status", (_req, res) => {
  res.json({ success: true, foodSnap: foodVision.isConfigured() });
});

const requireConfigured = (_req, _res, next) => {
  if (!foodVision.isConfigured()) {
    throw new AppError(503, "AI food recognition is not enabled on this server. You can still log food manually.", "AI_NOT_CONFIGURED");
  }
  next();
};

router.post("/food-snap", requireConfigured, aiLimiter, upload.single("image"), async (req, res) => {
  if (!req.file) throw new AppError(400, 'Please attach a photo (form field name: "image")');
  const mimeType = foodVision.sniffImageType(req.file.buffer);
  if (!mimeType) throw new AppError(400, "Unsupported image. Please use a JPG, PNG, WEBP or GIF photo.");

  const result = await foodVision.analyzeFoodImage({ buffer: req.file.buffer, mimeType });
  res.json({ success: true, result });
});

module.exports = router;
