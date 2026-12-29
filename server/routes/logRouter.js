// Shared CRUD router for "daily log" collections (food + activity).
const express = require("express");
const mongoose = require("mongoose");
const config = require("../config");
const { auth } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { AppError } = require("../middleware/errorHandler");
const { listQuerySchema } = require("../validators");
const { isValidDateStr, todayInTz, addDays } = require("../utils/dates");

const DEFAULT_LOOKBACK_DAYS = 90;

function createLogRouter({ Model, schema, build, label }) {
  const router = express.Router();
  router.use(auth);

  // GET /?from=YYYY-MM-DD&to=YYYY-MM-DD&limit=500   (default: last 90 days)
  router.get("/", validate(listQuerySchema, "query"), async (req, res) => {
    const { from, to, limit } = req.validatedQuery;
    const start = from || addDays(todayInTz(config.timezone), -DEFAULT_LOOKBACK_DAYS);
    const dateFilter = { $gte: start };
    if (to) dateFilter.$lte = to;

    const logs = await Model.find({ userId: req.user.id, date: dateFilter })
      .sort({ date: -1, createdAt: -1 })
      .limit(limit || 500)
      .lean();
    res.json({ success: true, count: logs.length, logs });
  });

  router.get("/:date", async (req, res) => {
    if (!isValidDateStr(req.params.date)) throw new AppError(400, "Date must look like YYYY-MM-DD");
    const logs = await Model.find({ userId: req.user.id, date: req.params.date }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, count: logs.length, logs });
  });

  router.post("/", validate(schema), async (req, res) => {
    const log = await Model.create(build(req));
    res.status(201).json({ success: true, log });
  });

  router.delete("/:id", async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(400, "Invalid id");
    // userId is part of the filter: you can only ever delete YOUR OWN entries.
    const deleted = await Model.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!deleted) throw new AppError(404, `${label} entry not found`);
    res.json({ success: true, message: `${label} entry deleted` });
  });

  return router;
}

module.exports = createLogRouter;
