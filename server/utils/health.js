// Small health-maths helpers shared by routes and the insights engine.

function calcBmi(weightKg, heightCm) {
  if (!weightKg || !heightCm) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

// WHO adult BMI categories
function bmiCategory(bmi) {
  if (bmi == null) return null;
  if (bmi < 18.5) return "underweight";
  if (bmi < 25) return "normal";
  if (bmi < 30) return "overweight";
  return "obese";
}

function defaultCalorieTarget(goal) {
  if (goal === "lose") return 1800;
  if (goal === "gain") return 2800;
  return 2200;
}

/** Mifflin-St Jeor resting energy estimate (kcal/day). */
function estimateBmr({ weight, height, age, gender }) {
  if (!weight || !height || !age) return null;
  const base = 10 * weight + 6.25 * height - 5 * age;
  const offset = gender === "male" ? 5 : gender === "female" ? -161 : -78;
  return Math.round(base + offset);
}

module.exports = { calcBmi, bmiCategory, defaultCalorieTarget, estimateBmr };
