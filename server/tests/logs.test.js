const { app, request, mongoose, connect, disconnect, registerUser } = require("./helpers");
const test = require("node:test");
const assert = require("node:assert/strict");

test.before(connect);
test.after(disconnect);

// ---------------- FOOD ----------------
test("food: add -> list -> by date (original returned an empty list for by-date)", async () => {
  const u = await registerUser();
  const add = await request(app).post("/api/food-log").set(u.headers).send({ name: "Rice", calories: 205, mealType: "lunch", date: "2026-11-30" });
  assert.equal(add.status, 201);
  assert.equal(add.body.log.date, "2026-11-30");
  assert.equal(add.body.log.userId, u.user.id);

  const byDate = await request(app).get("/api/food-log/2026-11-30").set(u.headers);
  assert.equal(byDate.body.logs.length, 1);
  assert.equal(byDate.body.logs[0].name, "Rice");

  const list = await request(app).get("/api/food-log?from=2026-11-01&to=2026-11-30").set(u.headers);
  assert.equal(list.body.count, 1);
});

test("food: calories sent as a string are coerced; defaults to today when no date is sent", async () => {
  const u = await registerUser();
  const res = await request(app).post("/api/food-log").set(u.headers).send({ name: "Apple", calories: "95", mealType: "snack" });
  assert.equal(res.status, 201);
  assert.equal(res.body.log.calories, 95);
  assert.match(res.body.log.date, /^\d{4}-\d{2}-\d{2}$/);
});

test("food: validation (negative/huge calories, bad meal type, bad/future date, empty name)", async () => {
  const u = await registerUser();
  const bad = [
    { name: "x", calories: -5, mealType: "lunch" },
    { name: "x", calories: 0, mealType: "lunch" },
    { name: "x", calories: 99999, mealType: "lunch" },
    { name: "x", calories: 100, mealType: "brunch" },
    { name: "x", calories: 100, mealType: "lunch", date: "yesterday" },
    { name: "x", calories: 100, mealType: "lunch", date: "2999-01-01" },
    { name: "   ", calories: 100, mealType: "lunch" },
    { name: "x", calories: "abc", mealType: "lunch" },
    { calories: 100, mealType: "lunch" },
  ];
  for (const body of bad) {
    const res = await request(app).post("/api/food-log").set(u.headers).send(body);
    assert.equal(res.status, 400, JSON.stringify(body));
  }
});

test("food: default list only covers the last 90 days; limit is honoured", async () => {
  const u = await registerUser();
  const FoodLog = mongoose.model("FoodLog");
  const docs = [];
  for (let i = 0; i < 5; i++) docs.push({ userId: u.user.id, name: `m${i}`, calories: 100, mealType: "snack", date: `2026-11-${10 + i}` });
  docs.push({ userId: u.user.id, name: "ancient", calories: 100, mealType: "snack", date: "2020-01-01" });
  await FoodLog.insertMany(docs);

  const all = await request(app).get("/api/food-log").set(u.headers);
  assert.ok(!all.body.logs.some((l) => l.name === "ancient"));
  const limited = await request(app).get("/api/food-log?limit=2&from=2026-11-01").set(u.headers);
  assert.equal(limited.body.logs.length, 2);
  assert.equal(limited.body.logs[0].date, "2026-11-14"); // newest first
  assert.equal((await request(app).get("/api/food-log?limit=99999").set(u.headers)).status, 400); // capped
});

test("food: users only see and delete their OWN entries", async () => {
  const a = await registerUser();
  const b = await registerUser();
  const log = (await request(app).post("/api/food-log").set(a.headers).send({ name: "Secret", calories: 100, mealType: "lunch", date: "2026-11-30" })).body.log;

  assert.equal((await request(app).get("/api/food-log/2026-11-30").set(b.headers)).body.logs.length, 0);
  assert.equal((await request(app).delete(`/api/food-log/${log._id}`).set(b.headers)).status, 404);
  assert.equal((await request(app).delete(`/api/food-log/${log._id}`).set(a.headers)).status, 200);
  assert.equal((await request(app).delete(`/api/food-log/${log._id}`).set(a.headers)).status, 404); // already gone
});

test("food: invalid id / invalid date params -> 400, never a 500", async () => {
  const u = await registerUser();
  assert.equal((await request(app).delete("/api/food-log/not-an-id").set(u.headers)).status, 400);
  assert.equal((await request(app).get("/api/food-log/2026-99-99").set(u.headers)).status, 400);
});

// ---------------- ACTIVITY ----------------
test("activity: add, list, by date, delete via the SAME route the UI uses", async () => {
  const u = await registerUser();
  const add = await request(app).post("/api/activity-logs").set(u.headers).send({ name: "Run", duration: 30, caloriesBurned: 250, date: "2026-11-30" });
  assert.equal(add.status, 201);
  const id = add.body.log._id;
  assert.equal((await request(app).get("/api/activity-logs/2026-11-30").set(u.headers)).body.logs.length, 1);
  assert.equal((await request(app).delete(`/api/activity-logs/${id}`).set(u.headers)).status, 200);
  assert.equal((await request(app).get("/api/activity-logs").set(u.headers)).body.logs.length, 0);
});

test("activity: accepts the legacy 'calories' field name", async () => {
  const u = await registerUser();
  const res = await request(app).post("/api/activity-logs").set(u.headers).send({ name: "Yoga", duration: 45, calories: 180 });
  assert.equal(res.status, 201);
  assert.equal(res.body.log.caloriesBurned, 180);
});

test("activity: validation", async () => {
  const u = await registerUser();
  const bad = [
    { name: "Run", duration: 0, caloriesBurned: 100 },
    { name: "Run", duration: 9999, caloriesBurned: 100 },
    { name: "Run", duration: 30, caloriesBurned: -1 },
    { name: "", duration: 30, caloriesBurned: 100 },
    { duration: 30, caloriesBurned: 100 },
    { name: "Run", duration: 30 },
  ];
  for (const body of bad) {
    assert.equal((await request(app).post("/api/activity-logs").set(u.headers).send(body)).status, 400, JSON.stringify(body));
  }
});

test("activity: other users can't delete my entries", async () => {
  const a = await registerUser();
  const b = await registerUser();
  const id = (await request(app).post("/api/activity-logs").set(a.headers).send({ name: "Run", duration: 30, caloriesBurned: 250 })).body.log._id;
  assert.equal((await request(app).delete(`/api/activity-logs/${id}`).set(b.headers)).status, 404);
});

test("the old buggy route shapes are gone (singular /activity-log, /api/user/*)", async () => {
  const u = await registerUser();
  assert.equal((await request(app).delete("/api/activity-log/abc").set(u.headers)).status, 404);
  assert.equal((await request(app).get("/api/user/goal").set(u.headers)).status, 404);
});
