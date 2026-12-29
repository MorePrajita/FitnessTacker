#!/usr/bin/env node
/**
 * LOAD TEST - measures how the API behaves with many simultaneous users.
 *
 *   1. Start a LOCAL server with rate limiting off (otherwise the limiter, correctly, blocks the test):
 *        Mac/Linux:   RATE_LIMIT_DISABLED=true npm start
 *        PowerShell:  $env:RATE_LIMIT_DISABLED="true"; npm start
 *   2. In another terminal:   npm run loadtest
 *        optional:            node scripts/loadtest.js http://localhost:5000 --logs 3000 --connections 100 --seconds 10
 *
 * It creates one throw-away "power user" with thousands of logs (through the API itself), runs
 * the scenarios below with autocannon, prints a table, then deletes the user.
 *
 * NEVER point this at your live/production site: it creates lots of data and hammers the server.
 * Numbers depend entirely on the machine: compare runs on the SAME machine, not across machines.
 */
const autocannon = require("autocannon");

const args = process.argv.slice(2);
const BASE = (args.find((a) => a.startsWith("http")) || "http://localhost:5000").replace(/\/$/, "");
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? Number(args[i + 1]) : def;
};
const LOGS = opt("logs", 3000);
const CONNECTIONS = opt("connections", 100);
const SECONDS = opt("seconds", 10);

const pad = (n) => String(n).padStart(2, "0");
const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysAgo = (n) => localDate(new Date(Date.now() - n * 86400000));
const TODAY = localDate(new Date());

async function api(method, path, token, body) {
  const res = await fetch(BASE + "/api" + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => null) };
}

async function pool(items, size, worker) {
  let i = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (i < items.length) await worker(items[i++]);
    })
  );
}

function run(title, { url, method = "GET", body }, token) {
  return new Promise((resolve) => {
    const inst = autocannon(
      {
        url: BASE + "/api" + url,
        method,
        connections: CONNECTIONS,
        duration: SECONDS,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      },
      (_err, r) => resolve({ title, r })
    );
    autocannon.track(inst, { renderProgressBar: false, renderResultsTable: false, renderLatencyTable: false });
  });
}

(async () => {
  const health = await fetch(BASE + "/api/health").catch(() => null);
  if (!health || !health.ok) {
    console.error(`Cannot reach ${BASE}. Start the server first (see the instructions at the top of this file).`);
    process.exit(2);
  }

  const email = `load_${Date.now()}@example.com`;
  const password = "LoadTest#123";
  const reg = await api("POST", "/auth/register", null, { name: "Load User", email, password });
  if (reg.status !== 201) throw new Error(`register failed: ${reg.status} ${JSON.stringify(reg.data)}`);
  const token = reg.data.token;
  await api("POST", "/profile", token, { age: 25, weight: 70, height: 175, gender: "male", goal: "lose", date: TODAY });

  console.log(`Seeding ${LOGS} meals + ${Math.round(LOGS * 0.4)} workouts spread over 400 days (through the API)...`);
  const types = ["breakfast", "lunch", "dinner", "snack"];
  const foods = Array.from({ length: LOGS }, (_, i) => ({ name: `Meal ${i}`, calories: 100 + (i % 600), mealType: types[i % 4], date: daysAgo(i % 400) }));
  const acts = Array.from({ length: Math.round(LOGS * 0.4) }, (_, i) => ({ name: `Run ${i}`, duration: 20 + (i % 40), caloriesBurned: 100 + (i % 300), date: daysAgo(i % 400) }));
  await pool(foods, 20, (b) => api("POST", "/food-log", token, b));
  await pool(acts, 20, (b) => api("POST", "/activity-logs", token, b));

  console.log(`Running ${CONNECTIONS} simultaneous connections for ${SECONDS}s per scenario...\n`);
  const scenarios = [
    ["Dashboard data (recent logs)", { url: `/food-log?from=${daysAgo(7)}&to=${TODAY}` }],
    ["Goal chart", { url: `/reports/goal?to=${TODAY}` }],
    ["Activity chart", { url: `/reports/activity?to=${TODAY}` }],
    ["Consistency chart", { url: `/reports/consistency?to=${TODAY}` }],
    ["Smart Coach insights", { url: `/insights?to=${TODAY}` }],
    ["Add a meal (write)", { url: "/food-log", method: "POST", body: { name: "load meal", calories: 300, mealType: "lunch", date: TODAY } }],
  ];

  // Pre-flight: every scenario must work ONCE before we hammer it, otherwise the numbers would be meaningless.
  for (const [title, cfg] of scenarios) {
    const probe = await api(cfg.method || "GET", cfg.url, token, cfg.body);
    if (probe.status < 200 || probe.status >= 300) {
      console.error(`Pre-flight failed for "${title}": HTTP ${probe.status} ${JSON.stringify(probe.data)}`);
      process.exit(1);
    }
  }

  const rows = [];
  for (const [title, cfg] of scenarios) rows.push(await run(title, cfg, token));

  const line = (c) => c.padEnd(32);
  console.log(`${line("Scenario")}${"req/s".padStart(8)}${"p50 ms".padStart(9)}${"p99 ms".padStart(9)}${"ok".padStart(8)}${"failed".padStart(8)}`);
  console.log("-".repeat(74));
  let blocked = false;
  for (const { title, r } of rows) {
    const failed = r.non2xx + r.errors + r.timeouts;
    if (r.statusCodeStats && r.statusCodeStats["429"]) blocked = true;
    console.log(`${line(title)}${String(Math.round(r.requests.average)).padStart(8)}${String(r.latency.p50).padStart(9)}${String(r.latency.p99).padStart(9)}${String(r["2xx"]).padStart(8)}${String(failed).padStart(8)}`);
    if (failed > 0) {
      const codes = Object.entries(r.statusCodeStats || {}).map(([c, v]) => `${c} x${v.count}`).join(", ");
      console.log(`${" ".repeat(4)}^ what came back: ${codes || "connection errors"}`);
    }
  }
  if (blocked) console.log("\nSome requests were blocked with 429: restart the server with RATE_LIMIT_DISABLED=true for a fair test.");
  console.log("\nTip: p50/p99 are the median and worst-1% response times in milliseconds. Fewer 'failed' and a lower p99 are better.");

  const del = await api("DELETE", "/auth/me", token, { password });
  console.log(del.status === 200 ? "Test user and all its data deleted." : `Could not delete the test user (status ${del.status}); remove ${email} from the admin panel.`);
})().catch((e) => {
  console.error("Load test failed:", e.message);
  process.exit(1);
});
