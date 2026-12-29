// "Smart Coach": turns a user's last 7 days of data into plain-language insights.
//
// IMPORTANT: this is deterministic, rule-based analytics - NOT a language model.
// That is deliberate: it works offline, costs nothing, is fully testable, and
// every sentence can be traced back to a number. Be accurate about this when you
// describe the project (call it "data-driven insights", not "AI").
const { estimateBmr } = require("../utils/health");
const { sum, round } = require("../utils/stats");

const WHO_WEEKLY_MINUTES = 150; // WHO guideline: >=150 min moderate activity / week (adults)
const KCAL_PER_KG = 7700; // widely used approximation for energy in 1 kg of body weight

/**
 * @param {object} p
 * @param {object} p.profile        user's profile document
 * @param {Array}  p.days           last 7 days, oldest first: {date,intake,meals,burn,minutes,workouts}
 * @param {Array}  p.weightTrend    recent {date,weight} rows, oldest first
 * @param {object} p.mealTotals     {breakfast,lunch,dinner,snack} calories over the window
 * @param {object} p.streak         {current,longest}
 */
function buildInsights({ profile, days, weightTrend = [], mealTotals = {}, streak = { current: 0, longest: 0 } }) {
  const target = profile.dailyCalorieIntake || 2000;
  const goal = profile.goal || "maintain";
  const loggedDays = days.filter((d) => d.meals > 0);
  const n = loggedDays.length;

  const avgIntake = n ? round(sum(loggedDays.map((d) => d.intake)) / n) : 0;
  const totalMinutes = sum(days.map((d) => d.minutes));
  const workouts = sum(days.map((d) => d.workouts));
  const avgBurnPerDay = round(sum(days.map((d) => d.burn)) / days.length);
  const ratio = n ? avgIntake / target : 0;

  // ---- weekly status (feeds the "On Track" card on the Reports page) --------
  let status = "getting_started";
  let intakeOk = null;
  if (n >= 3) {
    if (goal === "lose") intakeOk = ratio <= 1.05;
    else if (goal === "gain") intakeOk = ratio >= 0.9;
    else intakeOk = ratio >= 0.9 && ratio <= 1.1;
    status = intakeOk ? "on_track" : "needs_attention";
  }

  const headline =
    status === "getting_started"
      ? "Log meals on at least 3 days to unlock your weekly status"
      : `${status === "on_track" ? "On track" : "Needs attention"} - averaging ${avgIntake} kcal/day against your ${target} kcal target`;

  const insights = [];

  // ---- 1. intake vs target --------------------------------------------------
  if (n >= 3) {
    const pct = Math.round(Math.abs(ratio - 1) * 100);
    if (goal === "lose") {
      insights.push(
        intakeOk
          ? { id: "intake", type: "success", title: "Calories within target", text: `You averaged ${avgIntake} kcal on logged days - ${pct >= 1 ? `${pct}% ` : ""}${ratio <= 1 ? "under" : "right at"} your ${target} kcal goal.` }
          : { id: "intake", type: "warning", title: "Above your calorie target", text: `You averaged ${avgIntake} kcal on logged days, ${pct}% over your ${target} kcal target. Trimming one snack or a portion at dinner would close most of the gap.` }
      );
    } else if (goal === "gain") {
      insights.push(
        intakeOk
          ? { id: "intake", type: "success", title: "Eating enough to gain", text: `You averaged ${avgIntake} kcal on logged days against a ${target} kcal target.` }
          : { id: "intake", type: "warning", title: "Under your calorie target", text: `You averaged ${avgIntake} kcal, ${pct}% below your ${target} kcal gain target. Adding a calorie-dense snack (nuts, banana + peanut butter) can help.` }
      );
    } else {
      insights.push(
        intakeOk
          ? { id: "intake", type: "success", title: "Steady intake", text: `You averaged ${avgIntake} kcal on logged days - within 10% of your ${target} kcal target.` }
          : { id: "intake", type: "warning", title: "Intake is drifting", text: `You averaged ${avgIntake} kcal, ${pct}% ${ratio > 1 ? "above" : "below"} your ${target} kcal maintenance target.` }
      );
    }
  } else {
    insights.push({ id: "intake", type: "tip", title: "Not enough food data yet", text: `You logged meals on ${n} of the last 7 days. Log on at least 3 days to see how you compare with your calorie target.` });
  }

  // ---- 2. activity vs WHO guideline ----------------------------------------
  if (totalMinutes >= WHO_WEEKLY_MINUTES) {
    insights.push({ id: "activity", type: "success", title: "Activity goal reached", text: `${totalMinutes} active minutes in the last 7 days - above the WHO guideline of ${WHO_WEEKLY_MINUTES} minutes per week.` });
  } else if (workouts === 0) {
    insights.push({ id: "activity", type: "tip", title: "No workouts logged this week", text: `The WHO suggests ${WHO_WEEKLY_MINUTES} active minutes per week. Even three 20-minute walks would get you to ${60} minutes.` });
  } else {
    insights.push({ id: "activity", type: "info", title: "Activity progress", text: `${totalMinutes} of ${WHO_WEEKLY_MINUTES} recommended active minutes this week (${workouts} workout${workouts === 1 ? "" : "s"}). ${WHO_WEEKLY_MINUTES - totalMinutes} more minutes to reach the WHO guideline.` });
  }

  // ---- 3. logging streak ----------------------------------------------------
  if (streak.current >= 3) {
    insights.push({ id: "streak", type: "success", title: `${streak.current}-day logging streak`, text: `Consistent logging makes every chart more accurate. Your longest streak in the last 30 days is ${streak.longest} days.` });
  } else if (n < 4) {
    insights.push({ id: "streak", type: "tip", title: "Build a logging habit", text: "People who log most days get far better insights. Try logging right after each meal." });
  }

  // ---- 4. estimated weekly weight change -----------------------------------
  let estWeeklyChangeKg = null;
  const bmr = estimateBmr(profile);
  if (n >= 3 && bmr) {
    const tdee = bmr * 1.2 + avgBurnPerDay; // sedentary baseline + logged exercise
    estWeeklyChangeKg = round(((avgIntake - tdee) * 7) / KCAL_PER_KG, 2);
    const dir = estWeeklyChangeKg > 0 ? "gain" : "lose";
    const abs = Math.abs(estWeeklyChangeKg);
    let type = "info";
    if (goal === "lose") type = estWeeklyChangeKg < 0 ? "success" : "warning";
    else if (goal === "gain") type = estWeeklyChangeKg > 0 ? "success" : "warning";
    else type = abs <= 0.25 ? "success" : "info";
    const caveat = abs > 1 ? " That is a very large swing - check that you are logging all your meals." : "";
    insights.push({ id: "projection", type, title: "Projected weekly change", text: `At this pace you would ${dir} about ${abs} kg per week (estimate based on your logged intake and activity).${caveat}` });
  }

  // ---- 5. recorded weight trend --------------------------------------------
  if (weightTrend.length >= 2) {
    const first = weightTrend[0];
    const last = weightTrend[weightTrend.length - 1];
    const change = round(last.weight - first.weight, 1);
    if (change !== 0) {
      const good = (goal === "lose" && change < 0) || (goal === "gain" && change > 0) || goal === "maintain";
      insights.push({ id: "weight", type: good ? "success" : "info", title: "Weight trend", text: `${change > 0 ? "Up" : "Down"} ${Math.abs(change)} kg since ${first.date} (${first.weight} -> ${last.weight} kg).` });
    }
  }

  // ---- 6. snack share -------------------------------------------------------
  const mealSum = sum(Object.values(mealTotals));
  if (mealSum > 0) {
    const snackPct = Math.round(((mealTotals.snack || 0) / mealSum) * 100);
    if (snackPct >= 30) {
      insights.push({ id: "snacks", type: "tip", title: "Snacks are a big share", text: `Snacks made up ${snackPct}% of the calories you logged this week. Swapping one for fruit or sprouts is an easy win.` });
    }
  }

  return {
    status,
    headline,
    stats: {
      windowDays: days.length,
      loggedDays: n,
      avgIntake,
      targetCalories: target,
      avgBurnPerDay,
      totalMinutes,
      workouts,
      currentStreak: streak.current,
      longestStreak: streak.longest,
      estWeeklyChangeKg,
    },
    insights,
  };
}

module.exports = { buildInsights, WHO_WEEKLY_MINUTES };
