const { app, request, mongoose, connect, disconnect, registerUser, onboard } = require("./helpers");
const test = require("node:test");
const assert = require("node:assert/strict");

test.before(connect);
test.after(disconnect);

const TODAY = "2026-11-30";
const F = (u, name, calories, date, mealType = "lunch") => mongoose.model("FoodLog").create({ userId: u.user.id, name, calories, mealType, date });
const A = (u, name, duration, caloriesBurned, date) => mongoose.model("Activity").create({ userId: u.user.id, name, duration, caloriesBurned, date });

test("goal report: per-day consumed vs target, zero-filled, uses the browser's local 'today'", async () => {
  const u = await registerUser();
  await onboard(u, { dailyCalorieIntake: 2000, dailyCalorieBurn: 400 });
  await F(u, "a", 700, "2026-11-30");
  await F(u, "b", 900, "2026-11-30", "dinner");
  await F(u, "c", 2500, "2026-11-28");
  await A(u, "Run", 30, 450, "2026-11-30");

  const res = await request(app).get(`/api/reports/goal?to=${TODAY}`).set(u.headers);
  assert.equal(res.status, 200);
  assert.equal(res.body.trend.length, 7);
  assert.equal(res.body.trend[6].date, "2026-11-30");
  assert.equal(res.body.trend[0].date, "2026-11-24");
  const last = res.body.trend[6];
  assert.equal(last.consumedCalories, 1600);
  assert.equal(last.burnedCalories, 450);
  assert.equal(last.targetCalories, 2000);
  assert.equal(res.body.trend[4].consumedCalories, 2500); // 28th
  assert.equal(res.body.trend[5].consumedCalories, 0); // 29th: nothing logged -> 0, not missing
  assert.equal(res.body.summary.loggedDays, 2);
  assert.equal(res.body.summary.daysOverTarget, 1);
  assert.equal(res.body.summary.avgIntake, 2050);
});

test("goal report: flags users who haven't onboarded", async () => {
  const u = await registerUser();
  const res = await request(app).get(`/api/reports/goal?to=${TODAY}`).set(u.headers);
  assert.equal(res.body.needsOnboarding, true);
  assert.deepEqual(res.body.trend, []);
});

test("activity report: daily totals + summary", async () => {
  const u = await registerUser();
  await A(u, "Run", 30, 300, "2026-11-30");
  await A(u, "Yoga", 45, 150, "2026-11-30");
  await A(u, "Walk", 20, 90, "2026-11-27");
  const res = await request(app).get(`/api/reports/activity?to=${TODAY}`).set(u.headers);
  assert.equal(res.body.trend.length, 14);
  const today = res.body.trend[13];
  assert.deepEqual({ ...today }, { date: "2026-11-30", caloriesBurned: 450, minutes: 75, workouts: 2 });
  assert.equal(res.body.summary.totalBurned, 540);
  assert.equal(res.body.summary.activeDays, 2);
  assert.equal(res.body.summary.bestDay.date, "2026-11-30");
  assert.equal(res.body.summary.avgBurnPerActiveDay, 270);
});

test("body report: REAL weight history (original returned a single 'Current' point)", async () => {
  const u = await registerUser();
  await onboard(u, { weight: 72, date: "2026-11-01" });
  await request(app).put("/api/profile").set(u.headers).send({ weight: 71, date: "2026-11-15" });
  await request(app).put("/api/profile").set(u.headers).send({ weight: 69.5, date: "2026-11-29" });

  const res = await request(app).get(`/api/reports/body?to=${TODAY}`).set(u.headers);
  assert.deepEqual(res.body.trend.map((t) => t.weight), [72, 71, 69.5]);
  assert.deepEqual(res.body.trend.map((t) => t.date), ["2026-11-01", "2026-11-15", "2026-11-29"]);
  assert.equal(res.body.summary.change, -2.5);
  assert.equal(res.body.summary.startWeight, 72);
  assert.equal(res.body.summary.currentWeight, 69.5);
  assert.equal(res.body.summary.bmiCategory, "normal");
  assert.equal(res.body.summary.entries, 3);
});

test("body report: no data -> empty trend and null summary", async () => {
  const u = await registerUser();
  const res = await request(app).get(`/api/reports/body?to=${TODAY}`).set(u.headers);
  assert.deepEqual(res.body.trend, []);
  assert.equal(res.body.summary, null);
});

test("consistency report: includes MISSED days and computes streaks", async () => {
  const u = await registerUser();
  for (const d of ["2026-11-26", "2026-11-27", "2026-11-28", "2026-11-30"]) await F(u, "x", 100, d);
  await A(u, "Walk", 20, 80, "2026-11-29");
  await F(u, "old", 100, "2026-11-10");

  const res = await request(app).get(`/api/reports/consistency?to=${TODAY}`).set(u.headers);
  assert.equal(res.body.trend.length, 30);
  assert.equal(res.body.trend.filter((d) => d.logs === 0).length, 24); // gaps are visible, not hidden
  assert.equal(res.body.summary.activeDays, 6);
  assert.equal(res.body.summary.currentStreak, 5); // 26,27,28,29(activity),30
  assert.equal(res.body.summary.longestStreak, 5);
  assert.equal(res.body.summary.completionRate, 20);
});

test("consistency: a user with no logs gets zeros, not an error", async () => {
  const u = await registerUser();
  const res = await request(app).get(`/api/reports/consistency?to=${TODAY}`).set(u.headers);
  assert.equal(res.status, 200);
  assert.equal(res.body.summary.activeDays, 0);
  assert.equal(res.body.summary.currentStreak, 0);
});

test("reports never leak another user's data", async () => {
  const a = await registerUser();
  const b = await registerUser();
  await onboard(a);
  await F(a, "mine", 5000 > 4999 ? 1234 : 0, TODAY);
  const res = await request(app).get(`/api/reports/consistency?to=${TODAY}`).set(b.headers);
  assert.equal(res.body.summary.totalEntries, 0);
});

test("reports reject bad query params", async () => {
  const u = await registerUser();
  assert.equal((await request(app).get("/api/reports/goal?to=not-a-date").set(u.headers)).status, 400);
  assert.equal((await request(app).get("/api/reports/goal?days=100000").set(u.headers)).status, 400);
});

test("insights endpoint: status + headline come from real numbers", async () => {
  const u = await registerUser();
  await onboard(u, { goal: "lose", dailyCalorieIntake: 2000 });
  for (const d of ["2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30"]) {
    await F(u, "meal", 900, d, "lunch");
    await F(u, "meal2", 800, d, "dinner");
  }
  await A(u, "Run", 40, 350, "2026-11-30");
  const res = await request(app).get(`/api/insights?to=${TODAY}`).set(u.headers);
  assert.equal(res.status, 200);
  assert.equal(res.body.status, "on_track");
  assert.match(res.body.headline, /1700 kcal\/day against your 2000 kcal target/);
  assert.equal(res.body.stats.loggedDays, 5);
  assert.equal(res.body.stats.currentStreak, 5);
  assert.ok(res.body.insights.length >= 3);
});

test("insights endpoint: before onboarding -> friendly 'getting started' (no hard-coded fake percentage)", async () => {
  const u = await registerUser();
  const res = await request(app).get(`/api/insights?to=${TODAY}`).set(u.headers);
  assert.equal(res.status, 200);
  assert.equal(res.body.status, "getting_started");
  assert.deepEqual(res.body.insights, []);
});
