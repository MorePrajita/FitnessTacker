const { app, request, connect, disconnect, registerUser, onboard } = require("./helpers");
const test = require("node:test");
const assert = require("node:assert/strict");

test.before(connect);
test.after(disconnect);

test("register: creates account, returns token + user without password", async () => {
  const res = await request(app).post("/api/auth/register").send({ name: "Asha", email: "Asha@Example.com", password: "longenough1" });
  assert.equal(res.status, 201);
  assert.ok(res.body.token);
  assert.equal(res.body.user.email, "asha@example.com"); // normalised to lowercase
  assert.equal(res.body.user.role, "user");
  assert.equal(res.body.user.onboardingCompleted, false);
  assert.equal(res.body.user.password, undefined);
});

test("register: rejects bad input with clear 400 messages (no crashes, no stack leaks)", async () => {
  const cases = [
    [{ name: "A", email: "a@b.com", password: "longenough1" }, /Name must be at least 2/],
    [{ name: "Asha", email: "not-an-email", password: "longenough1" }, /valid email/],
    [{ name: "Asha", email: "ok@b.com", password: "short" }, /at least 8 characters/],
    [{ name: "Asha", email: "ok@b.com" }, /Password is required/],
    [{}, /required/],
  ];
  for (const [body, pattern] of cases) {
    const res = await request(app).post("/api/auth/register").send(body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.match(res.body.message, pattern);
  }
});

test("register: duplicate email -> 409", async () => {
  const body = { name: "Dup", email: "dup@example.com", password: "longenough1" };
  assert.equal((await request(app).post("/api/auth/register").send(body)).status, 201);
  const again = await request(app).post("/api/auth/register").send({ ...body, email: "DUP@example.com" });
  assert.equal(again.status, 409);
});

test("register: two simultaneous sign-ups with the same email -> exactly one wins", async () => {
  const body = { name: "Race", email: "race@example.com", password: "longenough1" };
  const [a, b] = await Promise.all([request(app).post("/api/auth/register").send(body), request(app).post("/api/auth/register").send(body)]);
  assert.deepEqual([a.status, b.status].sort(), [201, 409]);
});

test("login: success, wrong password, unknown email, missing fields", async () => {
  await request(app).post("/api/auth/register").send({ name: "Login", email: "login@example.com", password: "rightpass123" });

  const ok = await request(app).post("/api/auth/login").send({ email: "LOGIN@example.com", password: "rightpass123" });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);

  const wrong = await request(app).post("/api/auth/login").send({ email: "login@example.com", password: "nope" });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.message, "Incorrect email or password");

  const unknown = await request(app).post("/api/auth/login").send({ email: "ghost@example.com", password: "whatever1" });
  assert.equal(unknown.status, 401);
  assert.equal(unknown.body.message, wrong.body.message); // same message: can't probe which emails exist

  const missing = await request(app).post("/api/auth/login").send({ password: "x" });
  assert.equal(missing.status, 400); // original code crashed with a 500 and leaked a JS error here
  assert.doesNotMatch(JSON.stringify(missing.body), /toLowerCase|undefined|TypeError/);
});

test("login: onboardingCompleted flips to true once a profile exists", async () => {
  const u = await registerUser();
  await onboard(u);
  const res = await request(app).post("/api/auth/login").send({ email: u.email, password: "password123" });
  assert.equal(res.body.user.onboardingCompleted, true);
});

test("login: admin flag is reported as role 'admin'", async () => {
  const { makeAdmin } = require("./helpers");
  const u = await registerUser();
  await makeAdmin(u.user.id);
  const res = await request(app).post("/api/auth/login").send({ email: u.email, password: "password123" });
  assert.equal(res.body.user.role, "admin");
  assert.equal(res.body.user.isAdmin, true);
});

test("me: valid token returns user; missing / garbage / tampered tokens -> 401", async () => {
  const u = await registerUser();
  const me = await request(app).get("/api/auth/me").set(u.headers);
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, u.email);

  assert.equal((await request(app).get("/api/auth/me")).status, 401);
  assert.equal((await request(app).get("/api/auth/me").set("Authorization", "Bearer garbage")).status, 401);
  const tampered = u.token.slice(0, -3) + (u.token.endsWith("aaa") ? "bbb" : "aaa");
  assert.equal((await request(app).get("/api/auth/me").set("Authorization", `Bearer ${tampered}`)).status, 401);
});

test("protected routes reject anonymous requests", async () => {
  for (const path of ["/api/profile", "/api/food-log", "/api/activity-logs", "/api/reports/goal", "/api/insights", "/api/ai/status", "/api/admin/users"]) {
    const res = await request(app).get(path);
    assert.equal(res.status, 401, path);
  }
});

test("a token for a deleted account stops working on /me", async () => {
  const u = await registerUser();
  await require("mongoose").model("User").deleteOne({ _id: u.user.id });
  assert.equal((await request(app).get("/api/auth/me").set(u.headers)).status, 401);
});

test("health endpoint and unknown routes", async () => {
  const health = await request(app).get("/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.body.db, "connected");
  const nf = await request(app).get("/api/does-not-exist");
  assert.equal(nf.status, 404);
  const badJson = await request(app).post("/api/auth/login").set("Content-Type", "application/json").send("{not json");
  assert.equal(badJson.status, 400);
});

test("delete my account: needs the right password, removes the user AND all their data", async () => {
  const mongoose = require("mongoose");
  const u = await registerUser();
  await onboard(u);
  await request(app).post("/api/food-log").set(u.headers).send({ name: "x", calories: 100, mealType: "lunch" });

  assert.equal((await request(app).delete("/api/auth/me").set(u.headers).send({})).status, 400); // password missing
  assert.equal((await request(app).delete("/api/auth/me").set(u.headers).send({ password: "wrong-password" })).status, 403);
  assert.equal((await request(app).delete("/api/auth/me")).status, 401); // must be logged in

  const ok = await request(app).delete("/api/auth/me").set(u.headers).send({ password: "password123" });
  assert.equal(ok.status, 200);
  for (const m of ["Profile", "FoodLog", "WeightLog"]) assert.equal(await mongoose.model(m).countDocuments({ userId: u.user.id }), 0, m);
  assert.equal((await request(app).post("/api/auth/login").send({ email: u.email, password: "password123" })).status, 401);
});

test("admins can't delete themselves through the self-service route", async () => {
  const { makeAdmin } = require("./helpers");
  const a = await registerUser();
  await makeAdmin(a.user.id);
  assert.equal((await request(app).delete("/api/auth/me").set(a.headers).send({ password: "password123" })).status, 400);
});
