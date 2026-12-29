process.env.RATE_LIMIT_DISABLED = "false";
process.env.AUTH_RATE_LIMIT = "5";
const { app, request, connect, disconnect } = require("./helpers");
const test = require("node:test");
const assert = require("node:assert/strict");

test.before(connect);
test.after(disconnect);

test("login endpoint blocks brute-force guessing after 5 attempts", async () => {
  const statuses = [];
  for (let i = 0; i < 8; i++) {
    const res = await request(app).post("/api/auth/login").send({ email: "victim@example.com", password: `guess${i}` });
    statuses.push(res.status);
  }
  assert.deepEqual(statuses.slice(0, 5), [401, 401, 401, 401, 401]);
  assert.deepEqual(statuses.slice(5), [429, 429, 429]);
});

test("normal API traffic is not affected by the strict login limiter", async () => {
  const res = await request(app).get("/api/health");
  assert.equal(res.status, 200);
});
