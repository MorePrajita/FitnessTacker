const express = require("express");
const config = require("../config");
const Profile = require("../models/Profile");
const WeightLog = require("../models/WeightLog");
const FoodLog = require("../models/FoodLog");
const ActivityLog = require("../models/ActivityLog");
const { auth } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { AppError } = require("../middleware/errorHandler");
const { profileCreateSchema, profileUpdateSchema } = require("../validators");
const { calcBmi, bmiCategory, defaultCalorieTarget } = require("../utils/health");
const { todayInTz } = require("../utils/dates");

const router = express.Router();
router.use(auth);

async function saveProfile(userId, input, { requireExisting }) {
  const existing = await Profile.findOne({ userId }).lean();
  if (requireExisting && !existing) {
    throw new AppError(404, "No profile found. Please complete onboarding first.");
  }

  const { date, ...fields } = input;
  const merged = { ...(existing || {}), ...fields };
  const set = { ...fields };

  // BMI is always derived on the server from weight + height - never trusted from the client.
  if (merged.weight && merged.height) {
    const bmi = calcBmi(merged.weight, merged.height);
    set.bmi = bmi;
    set.bmiCategory = bmiCategory(bmi);
  }
  if (!existing) {
    set.goal = set.goal || "maintain";
    if (set.dailyCalorieIntake == null) set.dailyCalorieIntake = defaultCalorieTarget(set.goal);
  }

  const profile = await Profile.findOneAndUpdate(
    { userId },
    { $set: set },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true }
  ).lean();

  // Keep a weight history so the Body chart shows a real trend, not a single dot.
  if (fields.weight != null) {
    await WeightLog.updateOne(
      { userId, date: date || todayInTz(config.timezone) },
      { $set: { weight: fields.weight, bmi: profile.bmi } },
      { upsert: true }
    );
  }
  return profile;
}

router.get("/", async (req, res) => {
  const profile = await Profile.findOne({ userId: req.user.id }).lean();
  if (!profile) return res.status(404).json({ success: false, message: "No profile found. Please create one." });
  res.json(profile);
});

// Onboarding: create (or replace) the profile.
router.post("/", validate(profileCreateSchema), async (req, res) => {
  res.json(await saveProfile(req.user.id, req.body, { requireExisting: false }));
});

// Profile page: partial update.
router.put("/", validate(profileUpdateSchema), async (req, res) => {
  res.json(await saveProfile(req.user.id, req.body, { requireExisting: true }));
});

// All-time totals for the Profile page (the app only keeps recent logs in memory).
router.get("/stats", async (req, res) => {
  const userId = req.user.id;
  const [meals, workouts, profile] = await Promise.all([
    FoodLog.countDocuments({ userId }),
    ActivityLog.countDocuments({ userId }),
    Profile.findOne({ userId }).select("createdAt").lean(),
  ]);
  res.json({ success: true, meals, workouts, memberSince: profile?.createdAt || null });
});

module.exports = router;
