/**
 * Creates (or resets) a DEMO account with ~45 days of realistic data, so the
 * dashboard and every chart look alive on a fresh deployment.
 *
 *   npm run seed:demo                 (run once by hand)
 *   SEED_DEMO_ON_START=true           (server refreshes the demo data every time it boots,
 *                                      so "today" is never empty for people visiting your live demo)
 *
 * Demo login:  demo@fittrack.app  /  Demo@12345   (override with DEMO_EMAIL / DEMO_PASSWORD)
 * Safe to re-run: it wipes and rebuilds ONLY the demo user's data.
 */
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const config = require("../config");
const User = require("../models/User");
const Profile = require("../models/Profile");
const FoodLog = require("../models/FoodLog");
const ActivityLog = require("../models/ActivityLog");
const WeightLog = require("../models/WeightLog");
const { todayInTz, addDays } = require("../utils/dates");
const { calcBmi, bmiCategory } = require("../utils/health");

const DEMO_EMAIL = (process.env.DEMO_EMAIL || "demo@fittrack.app").toLowerCase();
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "Demo@12345";
const DAYS = 45;

// Small deterministic random generator -> the same demo data every run.
function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(2026);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (lo, hi) => Math.round(lo + rand() * (hi - lo));

const MEALS = {
  breakfast: [["Poha", 250], ["Idli (3) with sambar", 220], ["Oats with banana", 280], ["Paratha with curd", 350], ["Egg sandwich", 300], ["Upma", 230]],
  lunch: [["Dal rice", 480], ["Roti, sabzi and dal", 520], ["Chicken curry with rice", 650], ["Rajma chawal", 560], ["Veg pulao with raita", 480], ["Paneer wrap", 450]],
  dinner: [["Khichdi", 380], ["Roti with paneer bhurji", 460], ["Vegetable soup and toast", 320], ["Grilled chicken salad", 400], ["Dosa with chutney", 350], ["Curd rice", 330]],
  snack: [["Apple", 95], ["Roasted chana", 120], ["Masala chai and biscuits", 160], ["Banana", 105], ["Handful of almonds", 160], ["Sprouts chaat", 140]],
};
const WORKOUTS = [["Morning Walk", 35, 140], ["Running", 30, 330], ["Cycling", 40, 300], ["Yoga", 45, 160], ["Strength Training", 40, 240], ["Badminton", 45, 280]];

/** Rebuilds the demo account. Expects an open mongoose connection. */
async function seedDemo() {
  // reset only the demo user
  const old = await User.findOne({ email: DEMO_EMAIL });
  if (old) {
    await Promise.all([FoodLog, ActivityLog, WeightLog, Profile].map((M) => M.deleteMany({ userId: old._id })));
    await User.deleteOne({ _id: old._id });
  }
  const user = await User.create({ name: "Demo User", email: DEMO_EMAIL, password: await bcrypt.hash(DEMO_PASSWORD, 10) });

  const today = todayInTz(config.timezone);
  const food = [];
  const activity = [];
  const weights = [];

  for (let i = DAYS - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    const recent = i < 6; // keep the last 6 days complete -> a visible logging streak
    const skipped = !recent && rand() < 0.1;

    if (!skipped) {
      for (const type of ["breakfast", "lunch", "dinner"]) {
        if (!recent && type === "breakfast" && rand() < 0.2) continue;
        const [name, kcal] = pick(MEALS[type]);
        food.push({ userId: user._id, date, mealType: type, name, calories: Math.round(kcal * (0.9 + rand() * 0.25)) });
      }
      if (rand() < 0.65) {
        const [name, kcal] = pick(MEALS.snack);
        food.push({ userId: user._id, date, mealType: "snack", name, calories: kcal });
      }
    }
    if (rand() < 0.62 || i === 1) {
      const [name, mins, kcal] = pick(WORKOUTS);
      const m = Math.round(mins * (0.85 + rand() * 0.4));
      activity.push({ userId: user._id, date, name, duration: m, caloriesBurned: Math.round((kcal * m) / mins) });
    }
    if (i % 5 === 0 || i === 0) {
      // gentle downward trend: ~72.6 kg -> ~70.4 kg with small day-to-day noise
      const w = Math.round((72.6 - ((DAYS - 1 - i) / (DAYS - 1)) * 2.2 + (rand() - 0.5) * 0.4) * 10) / 10;
      weights.push({ userId: user._id, date, weight: w });
    }
  }

  const latest = weights[weights.length - 1].weight;
  const bmi = calcBmi(latest, 165);
  for (const w of weights) w.bmi = calcBmi(w.weight, 165);

  await Profile.create({
    userId: user._id, age: 22, gender: "female", height: 165, weight: latest, goal: "lose",
    bmi, bmiCategory: bmiCategory(bmi), dailyCalorieIntake: 1800, dailyCalorieBurn: 400, targetSteps: 8000,
  });
  await Promise.all([FoodLog.insertMany(food), ActivityLog.insertMany(activity), WeightLog.insertMany(weights)]);

  return { email: DEMO_EMAIL, password: DEMO_PASSWORD, meals: food.length, workouts: activity.length, weighIns: weights.length, days: DAYS };
}

module.exports = { seedDemo };

if (require.main === module) {
  (async () => {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
    const r = await seedDemo();
    console.log(`✅ Demo account ready: ${r.email} / ${r.password}`);
    console.log(`   ${r.meals} meals, ${r.workouts} workouts, ${r.weighIns} weigh-ins over ${r.days} days`);
    await mongoose.disconnect();
  })().catch((e) => { console.error("❌ Seed failed:", e.message); process.exit(1); });
}
