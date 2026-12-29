// Data behind the four report charts. All grouping is done in MongoDB by the
// user's local calendar day, and every series is zero-filled so a missed day
// shows up as a dip instead of silently disappearing.
const express = require("express");
const config = require("../config");
const Profile = require("../models/Profile");
const WeightLog = require("../models/WeightLog");
const { auth } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { reportQuerySchema } = require("../validators");
const { todayInTz, dateRange } = require("../utils/dates");
const { computeStreaks, sum, round } = require("../utils/stats");
const { loadDays } = require("../services/analytics");

const router = express.Router();
router.use(auth, validate(reportQuerySchema, "query"));

const windowFor = (req, defaultDays) => {
  const { to, days } = req.validatedQuery;
  const end = to || todayInTz(config.timezone);
  return { end, days: days || defaultDays, range: dateRange(end, days || defaultDays) };
};

// 1) GOAL: what you ate/burned each day versus your targets (last 7 days by default)
router.get("/goal", async (req, res) => {
  const { range } = windowFor(req, 7);
  const profile = await Profile.findOne({ userId: req.user.id }).lean();
  if (!profile) return res.json({ trend: [], needsOnboarding: true });

  const days = await loadDays(req.user.id, range);
  const targetCalories = profile.dailyCalorieIntake || 2000;
  const targetBurn = profile.dailyCalorieBurn || 400;

  const trend = days.map((d) => ({
    date: d.date,
    targetCalories,
    consumedCalories: d.intake,
    burnedCalories: d.burn,
    targetBurn,
    targetSteps: profile.targetSteps || 10000,
  }));

  const logged = days.filter((d) => d.meals > 0);
  res.json({
    trend,
    summary: {
      goal: profile.goal,
      targetCalories,
      targetBurn,
      loggedDays: logged.length,
      avgIntake: logged.length ? round(sum(logged.map((d) => d.intake)) / logged.length) : 0,
      daysOverTarget: logged.filter((d) => d.intake > targetCalories).length,
      daysBurnGoalMet: days.filter((d) => d.burn >= targetBurn).length,
    },
  });
});

// 2) ACTIVITY: calories burned + minutes per day (last 14 days by default)
router.get("/activity", async (req, res) => {
  const { range } = windowFor(req, 14);
  const days = await loadDays(req.user.id, range, { food: false }); // this chart doesn't need food data
  const trend = days.map((d) => ({ date: d.date, caloriesBurned: d.burn, minutes: d.minutes, workouts: d.workouts }));

  const active = days.filter((d) => d.workouts > 0);
  const best = active.reduce((b, d) => (!b || d.burn > b.burn ? d : b), null);
  res.json({
    trend,
    summary: {
      totalBurned: sum(days.map((d) => d.burn)),
      totalMinutes: sum(days.map((d) => d.minutes)),
      totalWorkouts: sum(days.map((d) => d.workouts)),
      activeDays: active.length,
      avgBurnPerActiveDay: active.length ? round(sum(active.map((d) => d.burn)) / active.length) : 0,
      bestDay: best ? { date: best.date, caloriesBurned: best.burn } : null,
    },
  });
});

// 3) BODY: real weight history from WeightLog (one point per day you saved your weight)
router.get("/body", async (req, res) => {
  const { end, days } = windowFor(req, 180);
  const from = dateRange(end, days)[0];

  const [profile, rows] = await Promise.all([
    Profile.findOne({ userId: req.user.id }).lean(),
    WeightLog.find({ userId: req.user.id, date: { $gte: from, $lte: end } }).sort({ date: 1 }).select("date weight bmi -_id").lean(),
  ]);

  let trend = rows;
  if (!trend.length && profile?.weight) {
    trend = [{ date: end, weight: profile.weight, bmi: profile.bmi }];
  }
  const first = trend[0];
  const last = trend[trend.length - 1];

  res.json({
    trend,
    summary: last
      ? {
          currentWeight: last.weight,
          startWeight: first.weight,
          change: round(last.weight - first.weight, 1),
          bmi: profile?.bmi ?? last.bmi ?? null,
          bmiCategory: profile?.bmiCategory ?? null,
          height: profile?.height ?? null,
          goal: profile?.goal ?? null,
          entries: trend.length,
        }
      : null,
  });
});

// 4) CONSISTENCY: did you log anything today? (last 30 days, missed days included)
router.get("/consistency", async (req, res) => {
  const { range } = windowFor(req, 30);
  const days = await loadDays(req.user.id, range);
  const trend = days.map((d) => ({ date: d.date, meals: d.meals, workouts: d.workouts, logs: d.meals + d.workouts }));

  const flags = trend.map((d) => d.logs > 0);
  const activeDays = flags.filter(Boolean).length;
  const { current, longest } = computeStreaks(flags);

  res.json({
    trend,
    summary: {
      windowDays: trend.length,
      activeDays,
      totalEntries: sum(trend.map((d) => d.logs)),
      currentStreak: current,
      longestStreak: longest,
      completionRate: Math.round((activeDays / trend.length) * 100),
    },
  });
});

module.exports = router;
