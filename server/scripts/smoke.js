#!/usr/bin/env node
/**
 * LIVE SMOKE TEST - walks through a real user's journey against a RUNNING API.
 * Use it right after deploying to confirm everything works end to end.
 *
 *   node scripts/smoke.js                               -> tests http://localhost:5000
 *   node scripts/smoke.js https://your-api.onrender.com -> tests your live backend
 *   node scripts/smoke.js <api-url> <frontend-url>      -> also checks CORS for your frontend
 *
 * It creates two throw-away accounts (smoke_...@example.com) and DELETES them at the end.
 * Exit code is 0 when everything passes, 1 otherwise (so it can run in CI too).
 */
const BASE = (process.argv[2] || "http://localhost:5000").replace(/\/$/, "");
const FRONTEND = process.argv[3] ? process.argv[3].replace(/\/$/, "") : null;

const results = [];
let failures = 0;

async function api(method, path, { token, body, headers = {} } = {}) {
  const res = await fetch(BASE + "/api" + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON body */
  }
  return { status: res.status, data, headers: res.headers };
}

async function check(id, title, fn) {
  try {
    await fn();
    results.push({ id, title, ok: true });
    console.log(`  PASS  ${id}  ${title}`);
  } catch (err) {
    failures++;
    results.push({ id, title, ok: false, why: err.message });
    console.log(`  FAIL  ${id}  ${title}\n          -> ${err.message}`);
  }
}

function expect(cond, message) {
  if (!cond) throw new Error(message);
}
const eq = (actual, expected, label) => expect(actual === expected, `${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);

// The user's LOCAL calendar day - exactly what the browser sends.
const pad = (n) => String(n).padStart(2, "0");
const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

(async () => {
  console.log(`\nFitTrack smoke test against ${BASE}\n`);

  // Pre-flight: if the API isn't reachable, say so ONCE instead of failing every check.
  try {
    await fetch(BASE + "/api/health", { signal: AbortSignal.timeout(30000) });
  } catch (err) {
    console.error(`Cannot reach ${BASE}/api/health (${err.cause?.code || err.message}).`);
    console.error("Is the server running? Free hosting (e.g. Render) can take ~50 seconds to wake up - try again in a minute.");
    process.exit(2);
  }
  const stamp = Date.now();
  const A = { email: `smoke_a_${stamp}@example.com`, password: "SmokeTest#123", name: "Smoke A" };
  const B = { email: `smoke_b_${stamp}@example.com`, password: "SmokeTest#123", name: "Smoke B" };
  const today = localDate();
  let tokenA, tokenB, foodId, activityId;

  console.log("-- Server & security");
  await check("API-01", "Health endpoint reports database connected", async () => {
    const r = await api("GET", "/health");
    eq(r.status, 200, "status");
    eq(r.data.db, "connected", "db");
  });
  if (FRONTEND) {
    await check("API-02", `CORS allows your frontend (${FRONTEND})`, async () => {
      const res = await fetch(BASE + "/api/auth/login", {
        method: "OPTIONS",
        headers: { Origin: FRONTEND, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type,authorization" },
      });
      eq(res.headers.get("access-control-allow-origin"), FRONTEND, "Access-Control-Allow-Origin");
    });
    await check("API-03", "CORS blocks other websites", async () => {
      const res = await fetch(BASE + "/api/auth/login", { method: "OPTIONS", headers: { Origin: "https://evil-site.example", "Access-Control-Request-Method": "POST" } });
      expect(!res.headers.get("access-control-allow-origin"), "evil origin was allowed!");
    });
  }
  await check("API-04", "Protected route without a token is rejected (401)", async () => eq((await api("GET", "/profile")).status, 401, "status"));

  console.log("\n-- Sign up & login");
  await check("API-05", "Register a new account", async () => {
    const r = await api("POST", "/auth/register", { body: A });
    eq(r.status, 201, "status");
    expect(r.data.token, "no token returned");
    expect(!JSON.stringify(r.data).includes("password"), "response leaks password field");
    tokenA = r.data.token;
  });
  await check("API-06", "Register with the same email again is refused (409)", async () => eq((await api("POST", "/auth/register", { body: A })).status, 409, "status"));
  await check("API-07", "Register with a weak password is refused (400)", async () => eq((await api("POST", "/auth/register", { body: { ...B, password: "123" } })).status, 400, "status"));
  await check("API-08", "Login with the wrong password is refused (401)", async () => eq((await api("POST", "/auth/login", { body: { email: A.email, password: "nope-nope-nope" } })).status, 401, "status"));
  await check("API-09", "Login with the right password works", async () => {
    const r = await api("POST", "/auth/login", { body: { email: A.email, password: A.password } });
    eq(r.status, 200, "status");
    tokenA = r.data.token;
    eq(r.data.user.onboardingCompleted, false, "onboardingCompleted");
  });
  await check("API-10", "Login with a missing field gives a clean 400 (not a 500)", async () => eq((await api("POST", "/auth/login", { body: { password: "x" } })).status, 400, "status"));

  console.log("\n-- Profile / onboarding");
  await check("API-11", "Profile is 404 before onboarding", async () => eq((await api("GET", "/profile", { token: tokenA })).status, 404, "status"));
  await check("API-12", "Onboarding SAVES the chosen calorie target and computes BMI", async () => {
    const r = await api("POST", "/profile", { token: tokenA, body: { age: 22, weight: 70, height: 175, gender: "female", goal: "lose", dailyCalorieIntake: 1800, dailyCalorieBurn: 500, targetSteps: 8000, date: today } });
    eq(r.status, 200, "status");
    eq(r.data.dailyCalorieIntake, 1800, "dailyCalorieIntake (original code ignored this and saved 2000)");
    eq(r.data.bmi, 22.9, "bmi");
  });
  await check("API-13", "Editing the profile (Profile page 'Save') works and recalculates BMI", async () => {
    const r = await api("PUT", "/profile", { token: tokenA, body: { weight: 68, date: today } });
    eq(r.status, 200, "status (original code returned 404 here)");
    eq(r.data.weight, 68, "weight");
    eq(r.data.bmi, 22.2, "bmi");
  });
  await check("API-14", "Invalid profile values are refused (400)", async () => eq((await api("PUT", "/profile", { token: tokenA, body: { weight: -5 } })).status, 400, "status"));

  console.log("\n-- Food & activity logging");
  await check("API-15", "Add three meals for today", async () => {
    for (const [name, calories, mealType] of [["Poha", 250, "breakfast"], ["Dal rice", 480, "lunch"], ["Khichdi", 380, "dinner"]]) {
      const r = await api("POST", "/food-log", { token: tokenA, body: { name, calories, mealType, date: today } });
      eq(r.status, 201, `status for ${name}`);
      foodId = r.data.log._id;
    }
  });
  await check("API-16", "Meals logged today are returned for today's date", async () => {
    const r = await api("GET", `/food-log/${today}`, { token: tokenA });
    eq(r.status, 200, "status");
    eq(r.data.logs.length, 3, "number of meals (original code always returned 0)");
  });
  await check("API-17", "Invalid meal (negative calories) is refused (400)", async () => eq((await api("POST", "/food-log", { token: tokenA, body: { name: "x", calories: -5, mealType: "lunch" } })).status, 400, "status"));
  await check("API-18", "Add a workout", async () => {
    const r = await api("POST", "/activity-logs", { token: tokenA, body: { name: "Running", duration: 30, caloriesBurned: 300, date: today } });
    eq(r.status, 201, "status");
    activityId = r.data.log._id;
  });
  await check("API-19", "Delete a workout (the exact route the UI uses)", async () => {
    eq((await api("DELETE", `/activity-logs/${activityId}`, { token: tokenA })).status, 200, "first delete (original code returned 404)");
    eq((await api("DELETE", `/activity-logs/${activityId}`, { token: tokenA })).status, 404, "second delete");
    // put one back so the charts below have activity data
    await api("POST", "/activity-logs", { token: tokenA, body: { name: "Running", duration: 30, caloriesBurned: 300, date: today } });
  });
  await check("API-20", "Another user cannot delete my meal", async () => {
    const r = await api("POST", "/auth/register", { body: B });
    tokenB = r.data.token;
    eq((await api("DELETE", `/food-log/${foodId}`, { token: tokenB })).status, 404, "status");
  });

  console.log("\n-- Charts (reports)");
  await check("API-21", "Goal chart: 7 days, today's total = 1,110 kcal", async () => {
    const r = await api("GET", `/reports/goal?to=${today}`, { token: tokenA });
    eq(r.status, 200, "status");
    eq(r.data.trend.length, 7, "days");
    const last = r.data.trend[6];
    eq(last.date, today, "last date");
    eq(last.consumedCalories, 1110, "consumed today");
    eq(last.targetCalories, 1800, "target");
    eq(last.burnedCalories, 300, "burned today");
  });
  await check("API-22", "Activity chart: 14 days with today's workout", async () => {
    const r = await api("GET", `/reports/activity?to=${today}`, { token: tokenA });
    eq(r.data.trend.length, 14, "days");
    eq(r.data.trend[13].caloriesBurned, 300, "today's burn");
  });
  await check("API-23", "Body chart: real weight history with the latest weight", async () => {
    const r = await api("GET", `/reports/body?to=${today}`, { token: tokenA });
    expect(r.data.trend.length >= 1, "no weight points");
    eq(r.data.summary.currentWeight, 68, "current weight");
  });
  await check("API-24", "Consistency chart: 30 days including missed days, streak counted", async () => {
    const r = await api("GET", `/reports/consistency?to=${today}`, { token: tokenA });
    eq(r.data.trend.length, 30, "days");
    expect(r.data.summary.currentStreak >= 1, "streak should be at least 1");
    eq(r.data.summary.activeDays, 1, "active days");
  });
  await check("API-25", "Smart Coach insights respond with a status and headline", async () => {
    const r = await api("GET", `/insights?to=${today}`, { token: tokenA });
    eq(r.status, 200, "status");
    expect(["getting_started", "on_track", "needs_attention"].includes(r.data.status), `unexpected status ${r.data.status}`);
    expect(typeof r.data.headline === "string" && r.data.headline.length > 0, "empty headline");
  });
  await check("API-26", "AI status endpoint answers (food photo AI on/off)", async () => {
    const r = await api("GET", "/ai/status", { token: tokenA });
    eq(r.status, 200, "status");
    expect(typeof r.data.foodSnap === "boolean", "foodSnap should be true/false");
    console.log(`          (AI food photo recognition is ${r.data.foodSnap ? "ENABLED" : "disabled - no API key set; the UI hides the button"})`);
  });

  console.log("\n-- Clean-up");
  await check("API-27", "Delete both throw-away test accounts and their data", async () => {
    eq((await api("DELETE", "/auth/me", { token: tokenA, body: { password: A.password } })).status, 200, "delete A");
    if (tokenB) eq((await api("DELETE", "/auth/me", { token: tokenB, body: { password: B.password } })).status, 200, "delete B");
    eq((await api("POST", "/auth/login", { body: { email: A.email, password: A.password } })).status, 401, "login after delete");
  });

  const passed = results.filter((r) => r.ok).length;
  console.log(`\n${failures === 0 ? "ALL GOOD" : "PROBLEMS FOUND"}: ${passed}/${results.length} checks passed.\n`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((err) => {
  console.error("\nCould not run the smoke test:", err.message);
  console.error(`Is the API running at ${BASE}?`);
  process.exit(2);
});
