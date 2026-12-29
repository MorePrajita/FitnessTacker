const { z } = require("zod");
const { isValidDateStr, latestPossibleDate } = require("./utils/dates");

const dateStr = z
  .string()
  .refine(isValidDateStr, "Date must look like YYYY-MM-DD")
  .refine((d) => d <= latestPossibleDate(), "Date cannot be in the future");

// ---------- Auth ----------
const registerSchema = z.object({
  name: z.string({ required_error: "Name is required" }).trim().min(2, "Name must be at least 2 characters").max(60, "Name is too long"),
  email: z.string({ required_error: "Email is required" }).trim().toLowerCase().email("Please enter a valid email address").max(254),
  password: z
    .string({ required_error: "Password is required" })
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be 72 characters or fewer"),
});

const loginSchema = z.object({
  email: z.string({ required_error: "Email is required" }).trim().toLowerCase().min(1, "Email is required"),
  password: z.string({ required_error: "Password is required" }).min(1, "Password is required"),
});

const deleteAccountSchema = z.object({ password: z.string({ required_error: "Password is required" }).min(1, "Password is required") });

// ---------- Profile ----------
const profileFields = {
  age: z.coerce.number().int("Age must be a whole number").min(5, "Age must be at least 5").max(120, "Age must be 120 or less"),
  weight: z.coerce.number().min(20, "Weight must be at least 20 kg").max(400, "Weight must be 400 kg or less"),
  height: z.coerce.number().min(80, "Height must be at least 80 cm").max(260, "Height must be 260 cm or less"),
  gender: z.enum(["male", "female", "other"], { errorMap: () => ({ message: "Gender must be male, female or other" }) }),
  goal: z.enum(["lose", "maintain", "gain"], { errorMap: () => ({ message: "Goal must be lose, maintain or gain" }) }),
  dailyCalorieIntake: z.coerce.number().int().min(800, "Calorie target must be at least 800").max(6000, "Calorie target must be 6000 or less"),
  dailyCalorieBurn: z.coerce.number().int().min(0).max(3000, "Burn goal must be 3000 or less"),
  targetSteps: z.coerce.number().int().min(0).max(100000),
  date: dateStr,
};

// POST /profile (onboarding): age, weight, height are mandatory
const profileCreateSchema = z.object({
  age: profileFields.age,
  weight: profileFields.weight,
  height: profileFields.height,
  gender: profileFields.gender.optional(),
  goal: profileFields.goal.optional(),
  dailyCalorieIntake: profileFields.dailyCalorieIntake.optional(),
  dailyCalorieBurn: profileFields.dailyCalorieBurn.optional(),
  targetSteps: profileFields.targetSteps.optional(),
  date: profileFields.date.optional(),
});

// PUT /profile (edit): everything optional, but at least one field
const profileUpdateSchema = z
  .object({
    age: profileFields.age.optional(),
    weight: profileFields.weight.optional(),
    height: profileFields.height.optional(),
    gender: profileFields.gender.optional(),
    goal: profileFields.goal.optional(),
    dailyCalorieIntake: profileFields.dailyCalorieIntake.optional(),
    dailyCalorieBurn: profileFields.dailyCalorieBurn.optional(),
    targetSteps: profileFields.targetSteps.optional(),
    date: profileFields.date.optional(),
  })
  .refine((o) => Object.keys(o).some((k) => k !== "date"), "Nothing to update");

// ---------- Logs ----------
const foodSchema = z.object({
  name: z.string({ required_error: "Food name is required" }).trim().min(1, "Food name is required").max(100, "Food name is too long"),
  calories: z.coerce.number({ invalid_type_error: "Calories must be a number" }).int("Calories must be a whole number").min(1, "Calories must be at least 1").max(5000, "Calories must be 5000 or less"),
  mealType: z.enum(["breakfast", "lunch", "dinner", "snack"], { errorMap: () => ({ message: "Meal type must be breakfast, lunch, dinner or snack" }) }),
  date: dateStr.optional(),
  source: z.enum(["manual", "ai"]).optional(),
});

const activitySchema = z.preprocess(
  // the UI historically sent `calories`; accept both names
  (v) => (v && typeof v === "object" && v.caloriesBurned == null && v.calories != null ? { ...v, caloriesBurned: v.calories } : v),
  z.object({
    name: z.string({ required_error: "Activity name is required" }).trim().min(1, "Activity name is required").max(100, "Activity name is too long"),
    duration: z.coerce.number({ invalid_type_error: "Duration must be a number" }).int("Duration must be whole minutes").min(1, "Duration must be at least 1 minute").max(600, "Duration must be 600 minutes or less"),
    caloriesBurned: z.coerce.number({ invalid_type_error: "Calories must be a number" }).int("Calories must be a whole number").min(1, "Calories must be at least 1").max(5000, "Calories must be 5000 or less"),
    date: dateStr.optional(),
  })
);

// ---------- Query strings ----------
const listQuerySchema = z.object({
  from: dateStr.optional(),
  to: dateStr.optional(),
  limit: z.coerce.number().int().min(1).max(1000).optional(),
});

const reportQuerySchema = z.object({
  to: dateStr.optional(), // the browser's local "today"
  days: z.coerce.number().int().min(1).max(365).optional(),
});

const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional(),
  page: z.coerce.number().int().min(1).optional(),
});

module.exports = {
  registerSchema,
  loginSchema,
  deleteAccountSchema,
  profileCreateSchema,
  profileUpdateSchema,
  foodSchema,
  activitySchema,
  listQuerySchema,
  reportQuerySchema,
  paginationSchema,
};
