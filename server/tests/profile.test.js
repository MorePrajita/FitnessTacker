const { app, request, mongoose, connect, disconnect, registerUser, onboard } = require("./helpers");
const test = require("node:test");
const assert = require("node:assert/strict");

test.before(connect);
test.after(disconnect);

test("onboarding SAVES the calorie targets the user chose (original code silently dropped them)", async () => {
  const u = await registerUser();
  const res = await onboard(u, { dailyCalorieIntake: 1800, dailyCalorieBurn: 500, targetSteps: 8000 });
  assert.equal(res.status, 200);
  assert.equal(res.body.dailyCalorieIntake, 1800);
  assert.equal(res.body.dailyCalorieBurn, 500);
  assert.equal(res.body.targetSteps, 8000);
  assert.equal(res.body.bmi, 22.9);
  assert.equal(res.body.bmiCategory, "normal");

  const got = await request(app).get("/api/profile").set(u.headers);
  assert.equal(got.body.dailyCalorieIntake, 1800);
});

test("onboarding without explicit calories falls back to a sensible default for the goal", async () => {
  const u = await registerUser();
  const res = await request(app).post("/api/profile").set(u.headers).send({ age: 30, weight: 80, height: 180, goal: "gain" });
  assert.equal(res.body.dailyCalorieIntake, 2800);
});

test("GET profile -> 404 before onboarding", async () => {
  const u = await registerUser();
  assert.equal((await request(app).get("/api/profile").set(u.headers)).status, 404);
});

test("PUT /profile (the Profile page 'Save') works, recalculates BMI, and logs weight", async () => {
  const u = await registerUser();
  await onboard(u);
  const res = await request(app).put("/api/profile").set(u.headers).send({ weight: 95, date: "2026-11-30" });
  assert.equal(res.status, 200);
  assert.equal(res.body.weight, 95);
  assert.equal(res.body.bmi, 31);
  assert.equal(res.body.bmiCategory, "obese");
  assert.equal(res.body.height, 175); // untouched fields survive a partial update
  const w = await mongoose.model("WeightLog").find({ userId: u.user.id }).lean();
  assert.ok(w.some((r) => r.date === "2026-11-30" && r.weight === 95));
});

test("PUT /profile before onboarding -> 404, with an empty body -> 400", async () => {
  const u = await registerUser();
  assert.equal((await request(app).put("/api/profile").set(u.headers).send({ weight: 70 })).status, 404);
  await onboard(u);
  assert.equal((await request(app).put("/api/profile").set(u.headers).send({})).status, 400);
});

test("profile validation rejects nonsense values", async () => {
  const u = await registerUser();
  const bad = [
    { age: 3, weight: 70, height: 175 },
    { age: 22, weight: -5, height: 175 },
    { age: 22, weight: 70, height: 900 },
    { age: 22, weight: 70, height: 175, goal: "bulk-up-fast" },
    { age: 22, weight: 70, height: 175, dailyCalorieIntake: 100 },
    { weight: 70, height: 175 }, // age missing
    { age: "abc", weight: 70, height: 175 },
  ];
  for (const body of bad) {
    const res = await request(app).post("/api/profile").set(u.headers).send(body);
    assert.equal(res.status, 400, JSON.stringify(body));
  }
});

test("a client can't inject its own BMI or userId", async () => {
  const u = await registerUser();
  const other = await registerUser();
  const res = await request(app).post("/api/profile").set(u.headers).send({ age: 22, weight: 70, height: 175, bmi: 99, userId: other.user.id });
  assert.equal(res.status, 200);
  assert.equal(res.body.bmi, 22.9);
  assert.equal(res.body.userId, u.user.id);
});

test("one weight entry per day (re-saving the same day updates, not duplicates)", async () => {
  const u = await registerUser();
  await onboard(u, { weight: 70, date: "2026-11-30" });
  await request(app).put("/api/profile").set(u.headers).send({ weight: 69.5, date: "2026-11-30" });
  const rows = await mongoose.model("WeightLog").find({ userId: u.user.id }).lean();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].weight, 69.5);
});

test("stats endpoint returns all-time totals", async () => {
  const u = await registerUser();
  await onboard(u);
  await request(app).post("/api/food-log").set(u.headers).send({ name: "Idli", calories: 120, mealType: "breakfast" });
  await request(app).post("/api/activity-logs").set(u.headers).send({ name: "Walk", duration: 20, caloriesBurned: 90 });
  const res = await request(app).get("/api/profile/stats").set(u.headers);
  assert.equal(res.body.meals, 1);
  assert.equal(res.body.workouts, 1);
  assert.ok(res.body.memberSince);
});
