// Data access behind the charts.
//
// Design note (measured, not guessed): for a per-user window of a few hundred rows,
// a projected `find()` + summing in Node was 3-4x FASTER than a MongoDB `$group`
// aggregation (aggregation carries a fixed per-query cost). Every query below is an
// indexed (userId, date) range scan that returns only the 2-3 fields we need.
const FoodLog = require("../models/FoodLog");
const ActivityLog = require("../models/ActivityLog");

const range = (from, to) => ({ $gte: from, $lte: to });

const fetchFood = (userId, from, to) =>
  FoodLog.find({ userId, date: range(from, to) }).select("date calories mealType -_id").lean();

const fetchActivity = (userId, from, to) =>
  ActivityLog.find({ userId, date: range(from, to) }).select("date caloriesBurned duration -_id").lean();

function foodByDay(rows) {
  const map = new Map();
  for (const r of rows) {
    const e = map.get(r.date) || { calories: 0, meals: 0 };
    e.calories += r.calories;
    e.meals += 1;
    map.set(r.date, e);
  }
  return map;
}

function activityByDay(rows) {
  const map = new Map();
  for (const r of rows) {
    const e = map.get(r.date) || { burn: 0, minutes: 0, workouts: 0 };
    e.burn += r.caloriesBurned;
    e.minutes += r.duration;
    e.workouts += 1;
    map.set(r.date, e);
  }
  return map;
}

/** Calories per meal type for rows whose date falls inside [from, to]. */
function mealTypeTotals(foodRows, from, to) {
  const out = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
  for (const r of foodRows) if (r.date >= from && r.date <= to) out[r.mealType] += r.calories;
  return out;
}

/** Merge food + activity maps into one zero-filled row per day (oldest first). */
function buildDays(dates, foodMap, actMap) {
  return dates.map((date) => {
    const f = foodMap.get(date);
    const a = actMap.get(date);
    return {
      date,
      intake: f ? f.calories : 0,
      meals: f ? f.meals : 0,
      burn: a ? a.burn : 0,
      minutes: a ? a.minutes : 0,
      workouts: a ? a.workouts : 0,
    };
  });
}

/**
 * Load one window of days. Pass { food: false } or { activity: false } to skip a
 * query the caller doesn't need. Also returns the raw rows for callers that want
 * extra breakdowns (e.g. meal types) without a second round trip.
 */
async function loadWindow(userId, dates, { food = true, activity = true } = {}) {
  const from = dates[0];
  const to = dates[dates.length - 1];
  const [foodRows, actRows] = await Promise.all([
    food ? fetchFood(userId, from, to) : [],
    activity ? fetchActivity(userId, from, to) : [],
  ]);
  return { days: buildDays(dates, foodByDay(foodRows), activityByDay(actRows)), foodRows, actRows };
}

const loadDays = async (userId, dates, opts) => (await loadWindow(userId, dates, opts)).days;

module.exports = { loadWindow, loadDays, buildDays, mealTypeTotals, foodByDay, activityByDay };
