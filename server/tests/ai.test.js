// The AI endpoint is tested with a FAKE vision provider - no real API key or network needed.
// (A live call with a real key is covered by the manual test MT-AI-02.)
const { app, request, connect, disconnect, registerUser } = require("./helpers");
const test = require("node:test");
const assert = require("node:assert/strict");
const foodVision = require("../services/foodVision");

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)]);
const realIsConfigured = foodVision.isConfigured;
const realAnalyze = foodVision.analyzeFoodImage;

test.before(connect);
test.after(async () => {
  foodVision.isConfigured = realIsConfigured;
  foodVision.analyzeFoodImage = realAnalyze;
  await disconnect();
});

test("with no API key: status says disabled and food-snap returns a clean 503 (not a crash)", async () => {
  foodVision.isConfigured = () => false;
  const u = await registerUser();
  const status = await request(app).get("/api/ai/status").set(u.headers);
  assert.equal(status.body.foodSnap, false);
  const res = await request(app).post("/api/ai/food-snap").set(u.headers).attach("image", JPEG, "meal.jpg");
  assert.equal(res.status, 503);
  assert.equal(res.body.code, "AI_NOT_CONFIGURED");
  assert.match(res.body.message, /log food manually/);
});

test("with a provider configured: returns the parsed estimate", async () => {
  foodVision.isConfigured = () => true;
  let received;
  foodVision.analyzeFoodImage = async (input) => {
    received = input;
    return { name: "Masala Dosa", calories: 410, items: [{ name: "Dosa", calories: 300 }], confidence: "high" };
  };
  const u = await registerUser();
  assert.equal((await request(app).get("/api/ai/status").set(u.headers)).body.foodSnap, true);
  const res = await request(app).post("/api/ai/food-snap").set(u.headers).attach("image", JPEG, "meal.jpg");
  assert.equal(res.status, 200);
  assert.equal(res.body.result.name, "Masala Dosa");
  assert.equal(res.body.result.calories, 410);
  assert.equal(received.mimeType, "image/jpeg"); // detected from the bytes
  assert.equal(received.buffer.length, JPEG.length);
});

test("rejects: no file, non-image disguised as .jpg, oversized file, anonymous caller", async () => {
  foodVision.isConfigured = () => true;
  foodVision.analyzeFoodImage = async () => ({ name: "x", calories: 1, items: [], confidence: "low" });
  const u = await registerUser();

  const none = await request(app).post("/api/ai/food-snap").set(u.headers);
  assert.equal(none.status, 400);

  const fake = await request(app).post("/api/ai/food-snap").set(u.headers).attach("image", Buffer.from("<script>alert(1)</script>".repeat(10)), { filename: "evil.jpg", contentType: "image/jpeg" });
  assert.equal(fake.status, 400);
  assert.match(fake.body.message, /Unsupported image/);

  const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(6 * 1024 * 1024)]);
  const tooBig = await request(app).post("/api/ai/food-snap").set(u.headers).attach("image", big, "big.jpg");
  assert.equal(tooBig.status, 413);

  const anon = await request(app).post("/api/ai/food-snap").attach("image", JPEG, "meal.jpg");
  assert.equal(anon.status, 401);
});

test("provider failures become friendly errors, never raw 500s", async () => {
  foodVision.isConfigured = () => true;
  const { AppError } = require("../middleware/errorHandler");
  const u = await registerUser();

  foodVision.analyzeFoodImage = async () => { throw new AppError(422, "We couldn't recognise any food in that photo.", "NO_FOOD"); };
  let res = await request(app).post("/api/ai/food-snap").set(u.headers).attach("image", JPEG, "meal.jpg");
  assert.equal(res.status, 422);
  assert.equal(res.body.code, "NO_FOOD");

  foodVision.analyzeFoodImage = async () => { throw new Error("socket hang up with secret internals"); };
  res = await request(app).post("/api/ai/food-snap").set(u.headers).attach("image", JPEG, "meal.jpg");
  assert.equal(res.status, 500);
  assert.doesNotMatch(res.body.message, /socket|secret/);
});

test("analyzeFoodImage builds the right Gemini request and parses the reply (fake fetch)", async () => {
  const config = require("../config");
  config.ai.provider = "gemini";
  config.ai.geminiKey = "fake-key";
  let seen;
  const fakeFetch = async (url, opts) => {
    seen = { url, opts, body: JSON.parse(opts.body) };
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"name":"Paneer Tikka","calories":320,"items":[],"confidence":"medium"}' }] } }] }) };
  };
  const out = await realAnalyze({ buffer: JPEG, mimeType: "image/jpeg" }, { fetchImpl: fakeFetch });
  assert.deepEqual(out, { name: "Paneer Tikka", calories: 320, items: [], confidence: "medium" });
  assert.match(seen.url, /generativelanguage\.googleapis\.com\/v1beta\/models\/.+:generateContent$/);
  assert.equal(seen.opts.headers["x-goog-api-key"], "fake-key");
  assert.equal(seen.body.contents[0].parts[1].inline_data.mime_type, "image/jpeg");
  assert.equal(seen.body.contents[0].parts[1].inline_data.data, JPEG.toString("base64"));
});

test("analyzeFoodImage builds the right Anthropic request and handles HTTP errors (fake fetch)", async () => {
  const config = require("../config");
  config.ai.provider = "anthropic";
  config.ai.anthropicKey = "fake-key";
  let seen;
  const okFetch = async (url, opts) => {
    seen = { url, opts, body: JSON.parse(opts.body) };
    return { ok: true, status: 200, json: async () => ({ content: [{ type: "text", text: '```json\n{"name":"Poha","calories":250,"items":[],"confidence":"high"}\n```' }] }) };
  };
  const out = await realAnalyze({ buffer: JPEG, mimeType: "image/png" }, { fetchImpl: okFetch });
  assert.equal(out.name, "Poha");
  assert.equal(seen.url, "https://api.anthropic.com/v1/messages");
  assert.equal(seen.opts.headers["x-api-key"], "fake-key");
  assert.equal(seen.body.messages[0].content[0].source.media_type, "image/png");

  const mk = (status) => async () => ({ ok: false, status, text: async () => "boom" });
  await assert.rejects(realAnalyze({ buffer: JPEG, mimeType: "image/jpeg" }, { fetchImpl: mk(429) }), { code: "AI_BUSY" });
  await assert.rejects(realAnalyze({ buffer: JPEG, mimeType: "image/jpeg" }, { fetchImpl: mk(401) }), { code: "AI_MISCONFIGURED" });
  await assert.rejects(realAnalyze({ buffer: JPEG, mimeType: "image/jpeg" }, { fetchImpl: mk(500) }), { code: "AI_UPSTREAM" });
  const timeout = async () => { const e = new Error("t"); e.name = "TimeoutError"; throw e; };
  await assert.rejects(realAnalyze({ buffer: JPEG, mimeType: "image/jpeg" }, { fetchImpl: timeout }), { code: "AI_TIMEOUT" });
});
