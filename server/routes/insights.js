const express = require("express");
const config = require("../config");
const Profile = require("../models/Profile");
const WeightLog = require("../models/WeightLog");
const { auth } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { reportQuerySchema } = require("../validators");
const { todayInTz, dateRange } = require("../utils/dates");
const { computeStreaks } = require("../utils/stats");
const { loadWindow, mealTypeTotals } = require("../services/analytics");
const { buildInsights } = require("../services/insights");

const router = express.Router();
router.use(auth, validate(reportQuerySchema, "query"));

router.get("/", async (req, res) => {
  const end = req.validatedQuery.to || todayInTz(config.timezone);
  const week = dateRange(end, 7);
  const month = dateRange(end, 30);

  const profile = await Profile.findOne({ userId: req.user.id }).lean();
  if (!profile) {
    return res.json({
      success: true,
      status: "getting_started",
      headline: "Finish your profile to unlock insights",
      stats: null,
      insights: [],
    });
  }

  const [{ days: monthDays, foodRows }, weightRows] = await Promise.all([
    loadWindow(req.user.id, month), // one pair of queries serves the weekly stats, the streak AND meal-type totals
    WeightLog.find({ userId: req.user.id, date: { $gte: month[0], $lte: end } }).sort({ date: 1 }).select("date weight -_id").lean(),
  ]);

  const weekDays = monthDays.slice(-7);
  const mealTotals = mealTypeTotals(foodRows, week[0], end);
  const streak = computeStreaks(monthDays.map((d) => d.meals + d.workouts > 0));

  res.json({ success: true, ...buildInsights({ profile, days: weekDays, weightTrend: weightRows, mealTotals, streak }) });
});

module.exports = router;
