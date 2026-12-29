require("./helpers");
const test = require("node:test");
const assert = require("node:assert/strict");
const { isValidDateStr, addDays, dateRange, todayInTz } = require("../utils/dates");
const { calcBmi, bmiCategory, estimateBmr, defaultCalorieTarget } = require("../utils/health");
const { computeStreaks } = require("../utils/stats");
const { buildInsights } = require("../services/insights");
const { parseModelJson, sniffImageType } = require("../services/foodVision");

test("dates: validation accepts real days and rejects impossible ones", () => {
  assert.equal(isValidDateStr("2026-02-28"), true);
  assert.equal(isValidDateStr("2028-02-29"), true); // leap year
  assert.equal(isValidDateStr("2026-02-29"), false); // not a leap year
  assert.equal(isValidDateStr("2026-13-01"), false);
  assert.equal(isValidDateStr("26-1-1"), false);
  assert.equal(isValidDateStr("2026-11-30T00:00:00Z"), false);
  assert.equal(isValidDateStr(null), false);
});

test("dates: addDays crosses month/year boundaries", () => {
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.deepEqual(dateRange("2026-11-30", 3), ["2026-11-28", "2026-11-29", "2026-11-30"]);
});

test("dates: todayInTz respects the timezone (not the server's UTC clock)", () => {
  // Kiritimati (UTC+14) is always the same day or one day ahead of Baker Island (UTC-12)
  const ahead = todayInTz("Pacific/Kiritimati");
  const behind = todayInTz("Etc/GMT+12");
  assert.ok(ahead >= behind);
  assert.match(ahead, /^\d{4}-\d{2}-\d{2}$/);
});

test("health: BMI and WHO categories", () => {
  assert.equal(calcBmi(70, 175), 22.9);
  assert.equal(calcBmi(null, 175), null);
  assert.equal(bmiCategory(17), "underweight");
  assert.equal(bmiCategory(18.5), "normal");
  assert.equal(bmiCategory(24.9), "normal");
  assert.equal(bmiCategory(25), "overweight");
  assert.equal(bmiCategory(30), "obese");
  assert.equal(defaultCalorieTarget("lose"), 1800);
  assert.equal(defaultCalorieTarget("gain"), 2800);
  assert.equal(estimateBmr({ weight: 70, height: 175, age: 22, gender: "male" }), 1689) // 10*70 + 6.25*175 - 5*22 + 5 = 1688.75;
});

test("streaks: counts back from today, and doesn't punish an empty 'today'", () => {
  assert.deepEqual(computeStreaks([true, true, false, true, true, true]), { current: 3, longest: 3 });
  // today (last) not logged yet -> streak still counts through yesterday
  assert.deepEqual(computeStreaks([false, true, true, true, false]), { current: 3, longest: 3 });
  assert.deepEqual(computeStreaks([false, false, false]), { current: 0, longest: 0 });
  assert.deepEqual(computeStreaks([]), { current: 0, longest: 0 });
  assert.deepEqual(computeStreaks([true, true, true, true]), { current: 4, longest: 4 });
});

const mkDays = (arr) =>
  arr.map((d, i) => ({ date: `2026-11-${String(24 + i).padStart(2, "0")}`, intake: 0, meals: 0, burn: 0, minutes: 0, workouts: 0, ...d }));

test("insights: 'getting started' with fewer than 3 logged days", () => {
  const out = buildInsights({ profile: { dailyCalorieIntake: 2000, goal: "lose" }, days: mkDays([{ intake: 1800, meals: 3 }, {}, {}, {}, {}, {}, {}]) });
  assert.equal(out.status, "getting_started");
  assert.equal(out.stats.loggedDays, 1);
});

test("insights: on track for 'lose' when average intake is under target", () => {
  const days = mkDays(Array.from({ length: 7 }, () => ({ intake: 1700, meals: 3, burn: 300, minutes: 30, workouts: 1 })));
  const out = buildInsights({ profile: { dailyCalorieIntake: 1800, goal: "lose", weight: 70, height: 175, age: 22, gender: "male" }, days, streak: { current: 7, longest: 7 } });
  assert.equal(out.status, "on_track");
  assert.equal(out.stats.avgIntake, 1700);
  assert.equal(out.stats.totalMinutes, 210);
  const types = Object.fromEntries(out.insights.map((i) => [i.id, i.type]));
  assert.equal(types.intake, "success");
  assert.equal(types.activity, "success"); // 210 min >= WHO 150
  assert.equal(types.streak, "success");
  assert.ok(out.stats.estWeeklyChangeKg < 0); // 1700 kcal is below estimated maintenance
});

test("insights: needs attention when 'lose' goal and eating 20% over", () => {
  const days = mkDays(Array.from({ length: 7 }, () => ({ intake: 2400, meals: 3 })));
  const out = buildInsights({ profile: { dailyCalorieIntake: 2000, goal: "lose" }, days });
  assert.equal(out.status, "needs_attention");
  assert.equal(out.insights.find((i) => i.id === "intake").type, "warning");
});

test("insights: 'gain' goal is flagged when under-eating; maintain needs +/-10%", () => {
  const under = buildInsights({ profile: { dailyCalorieIntake: 2800, goal: "gain" }, days: mkDays(Array.from({ length: 7 }, () => ({ intake: 2000, meals: 3 }))) });
  assert.equal(under.status, "needs_attention");
  const ok = buildInsights({ profile: { dailyCalorieIntake: 2200, goal: "maintain" }, days: mkDays(Array.from({ length: 7 }, () => ({ intake: 2300, meals: 3 }))) });
  assert.equal(ok.status, "on_track");
});

test("insights: warns when estimated change is implausibly large (under-logging)", () => {
  const days = mkDays(Array.from({ length: 7 }, () => ({ intake: 400, meals: 1 })));
  const out = buildInsights({ profile: { dailyCalorieIntake: 2000, goal: "lose", weight: 70, height: 175, age: 22, gender: "male" }, days });
  assert.match(out.insights.find((i) => i.id === "projection").text, /logging all your meals/);
});

test("foodVision: parseModelJson handles fences, chatter, and clamps absurd numbers", () => {
  const r = parseModelJson('Sure!\n```json\n{"name":"Masala Dosa","calories":"410","items":[{"name":"Dosa","calories":300}],"confidence":"high"}\n```');
  assert.equal(r.name, "Masala Dosa");
  assert.equal(r.calories, 410);
  assert.equal(r.confidence, "high");
  assert.equal(parseModelJson('{"name":"Feast","calories":99999,"items":[],"confidence":"low"}').calories, 3000);
});

test("foodVision: rejects 'no food', non-JSON and wrong-shaped answers", () => {
  assert.throws(() => parseModelJson('{"name":"","calories":0,"items":[],"confidence":"low"}'), { code: "NO_FOOD" });
  assert.throws(() => parseModelJson("I cannot help with that"), { code: "AI_BAD_RESPONSE" });
  assert.throws(() => parseModelJson('{"name":"x","calories":"lots"}'), { code: "AI_BAD_RESPONSE" });
  assert.throws(() => parseModelJson(undefined), { code: "AI_BAD_RESPONSE" });
});

test("foodVision: sniffImageType trusts real file bytes, not claimed type", () => {
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)]);
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(20)]);
  const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP"), Buffer.alloc(10)]);
  assert.equal(sniffImageType(jpeg), "image/jpeg");
  assert.equal(sniffImageType(png), "image/png");
  assert.equal(sniffImageType(webp), "image/webp");
  assert.equal(sniffImageType(Buffer.from("<html>not an image</html>")), null);
  assert.equal(sniffImageType(Buffer.alloc(3)), null);
});
