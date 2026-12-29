import { describe, expect, it } from "vitest";
import { addDays, entryDate, formatShort, localDateStr, parseDateStr } from "./date";
import { bmiCategoryOf, bmiOf, estimateBmr, recommendedGoalFor, suggestCalorieTarget, weightAtBmi } from "./health";

describe("date utils (run with TZ=Asia/Kolkata to prove the India fix)", () => {
  it("localDateStr uses the LOCAL calendar day, not UTC", () => {
    // 20:00 UTC on 29 Nov is 01:30 AM on 30 Nov in India
    const lateNightIst = new Date("2026-11-29T20:00:00Z");
    if (new Date().getTimezoneOffset() === -330) {
      expect(localDateStr(lateNightIst)).toBe("2026-11-30");
      // what the ORIGINAL code did - wrong for India:
      expect(lateNightIst.toISOString().split("T")[0]).toBe("2026-11-29");
    } else {
      expect(localDateStr(lateNightIst)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("parseDateStr gives local midnight (no off-by-one from UTC parsing)", () => {
    const d = parseDateStr("2026-11-30");
    expect([d.getFullYear(), d.getMonth() + 1, d.getDate()]).toEqual([2026, 11, 30]);
    expect([d.getHours(), d.getMinutes()]).toEqual([0, 0]);
  });

  it("addDays crosses month and year boundaries", () => {
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-11-30", 0)).toBe("2026-11-30");
  });

  it("entryDate prefers the stored date and falls back to createdAt for old entries", () => {
    expect(entryDate({ date: "2026-11-30", createdAt: "2026-11-29T20:00:00Z" })).toBe("2026-11-30");
    expect(entryDate({})).toBe("");
    expect(entryDate({ createdAt: "2026-11-29T07:00:00Z" })).toMatch(/^2026-11-(29|30)$/);
  });

  it("formatShort renders day and month", () => {
    expect(formatShort("2026-11-30")).toMatch(/30/);
  });
});

describe("health utils", () => {
  it("BMI and WHO categories", () => {
    expect(bmiOf(70, 175)).toBe(22.9);
    expect(bmiCategoryOf(17)).toBe("underweight");
    expect(bmiCategoryOf(18.5)).toBe("normal");
    expect(bmiCategoryOf(25)).toBe("overweight");
    expect(bmiCategoryOf(30)).toBe("obese");
  });

  it("recommended goal follows BMI", () => {
    expect(recommendedGoalFor(17)).toBe("gain");
    expect(recommendedGoalFor(22)).toBe("maintain");
    expect(recommendedGoalFor(27)).toBe("lose");
  });

  it("BMR matches the server's Mifflin-St Jeor value", () => {
    expect(estimateBmr({ weight: 70, height: 175, age: 22, gender: "male" })).toBe(1689);
  });

  it("calorie target depends on the person, not a fixed number", () => {
    const tall = { weight: 90, height: 185, age: 25, gender: "male" as const };
    const small = { weight: 48, height: 152, age: 25, gender: "female" as const };
    expect(suggestCalorieTarget(tall, "maintain")).toBeGreaterThan(suggestCalorieTarget(small, "maintain") + 500);
  });

  it("goal adjusts the target: lose < maintain < gain", () => {
    const p = { weight: 70, height: 175, age: 22, gender: "male" as const };
    const lose = suggestCalorieTarget(p, "lose");
    const keep = suggestCalorieTarget(p, "maintain");
    const gain = suggestCalorieTarget(p, "gain");
    expect(lose).toBeLessThan(keep);
    expect(keep).toBeLessThan(gain);
    expect(lose % 50).toBe(0);
  });

  it("never recommends below a safe minimum", () => {
    expect(suggestCalorieTarget({ weight: 40, height: 150, age: 70, gender: "female" }, "lose")).toBe(1200);
    expect(suggestCalorieTarget({ weight: 45, height: 155, age: 70, gender: "male" }, "lose")).toBe(1500);
  });

  it("weightAtBmi inverts BMI", () => {
    expect(weightAtBmi(24.9, 175)).toBe(76.3);
    expect(bmiOf(weightAtBmi(22, 170), 170)).toBe(22);
  });
});

import { planFor } from "./health";
describe("weight plan", () => {
  it("lose: distance to BMI 24.9 at 0.5 kg/week", () => {
    const plan = planFor("lose", 90, 175)!;
    expect(plan.targetWeight).toBe(76.3);
    expect(plan.diffKg).toBe(13.7);
    expect(plan.weeks).toBe(28); // 13.7 / 0.5 = 27.4 -> 28
    expect(plan.pace).toBe(0.5);
  });
  it("gain: distance to BMI 18.5 at 0.25 kg/week", () => {
    const plan = planFor("gain", 50, 175)!;
    expect(plan.targetWeight).toBe(56.7);
    expect(plan.weeks).toBe(Math.ceil(6.7 / 0.25));
  });
  it("returns null when no change is needed, or for maintain", () => {
    expect(planFor("lose", 70, 175)).toBeNull(); // already under 76.3
    expect(planFor("gain", 70, 175)).toBeNull();
    expect(planFor("maintain", 90, 175)).toBeNull();
  });
});

import { formatBmi } from "./health";
describe("formatBmi", () => {
  it("always shows one decimal", () => {
    expect(formatBmi(22)).toBe("22.0");
    expect(formatBmi(22.9)).toBe("22.9");
    expect(formatBmi(30.04)).toBe("30.0");
  });
});
