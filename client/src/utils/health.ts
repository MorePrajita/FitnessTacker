import type { BmiCategory, Goal } from "../types";

export type Gender = "male" | "female" | "other";

/** Always one decimal ("22.0", "22.9") so it looks consistent everywhere. */
export const formatBmi = (bmi: number): string => bmi.toFixed(1);

export const bmiOf = (weightKg: number, heightCm: number): number => {
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
};

// WHO adult categories
export const bmiCategoryOf = (bmi: number): BmiCategory =>
  bmi < 18.5 ? "underweight" : bmi < 25 ? "normal" : bmi < 30 ? "overweight" : "obese";

/** Goal we suggest by default from BMI (the user can still choose differently). */
export const recommendedGoalFor = (bmi: number): Goal => (bmi < 18.5 ? "gain" : bmi < 25 ? "maintain" : "lose");

/** Resting energy use, Mifflin-St Jeor equation (kcal/day). */
export const estimateBmr = (p: { weight: number; height: number; age: number; gender: Gender }): number => {
  const base = 10 * p.weight + 6.25 * p.height - 5 * p.age;
  const offset = p.gender === "male" ? 5 : p.gender === "female" ? -161 : -78;
  return Math.round(base + offset);
};

const LIGHT_ACTIVITY = 1.375;

/**
 * Suggested daily calories: maintenance (BMR x light-activity) adjusted for the goal,
 * rounded to the nearest 50, never below commonly used safe minimums.
 */
export const suggestCalorieTarget = (p: { weight: number; height: number; age: number; gender: Gender }, goal: Goal): number => {
  const maintenance = estimateBmr(p) * LIGHT_ACTIVITY;
  const adjusted = goal === "lose" ? maintenance - 500 : goal === "gain" ? maintenance + 300 : maintenance;
  const floor = p.gender === "male" ? 1500 : 1200;
  return Math.max(floor, Math.round(adjusted / 50) * 50);
};

/** Body weight (kg) that corresponds to a given BMI at a given height. */
export const weightAtBmi = (bmi: number, heightCm: number): number => {
  const m = heightCm / 100;
  return Math.round(bmi * m * m * 10) / 10;
};

/** Gentle, sustainable pace used for time estimates (kg per week). */
export const PACE_KG_PER_WEEK: Record<Exclude<Goal, "maintain">, number> = { lose: 0.5, gain: 0.25 };

export interface WeightPlan {
  targetWeight: number;
  diffKg: number;
  weeks: number;
  pace: number;
}

/**
 * Honest estimate for lose/gain goals: distance to the edge of the healthy BMI range
 * (24.9 for losing, 18.5 for gaining) at a gentle weekly pace. Null if no change is needed
 * or the goal is "maintain".
 */
export const planFor = (goal: Goal, weightKg: number, heightCm: number): WeightPlan | null => {
  if (goal === "maintain") return null;
  const targetWeight = goal === "lose" ? weightAtBmi(24.9, heightCm) : weightAtBmi(18.5, heightCm);
  if ((goal === "lose" && weightKg <= targetWeight) || (goal === "gain" && weightKg >= targetWeight)) return null;
  const diff = Math.abs(weightKg - targetWeight);
  const pace = PACE_KG_PER_WEEK[goal];
  return { targetWeight, diffKg: Math.round(diff * 10) / 10, weeks: Math.ceil(diff / pace), pace };
};
