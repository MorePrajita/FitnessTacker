const mongoose = require("mongoose");

const profileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    age: { type: Number, min: 5, max: 120 },
    gender: { type: String, enum: ["male", "female", "other"] },
    height: { type: Number, min: 80, max: 260 }, // cm
    weight: { type: Number, min: 20, max: 400 }, // kg
    goal: { type: String, enum: ["lose", "maintain", "gain"], default: "maintain" },
    bmi: { type: Number },
    bmiCategory: { type: String, enum: ["underweight", "normal", "overweight", "obese"] },
    dailyCalorieIntake: { type: Number, default: 2000, min: 800, max: 6000 },
    dailyCalorieBurn: { type: Number, default: 400, min: 0, max: 3000 },
    targetSteps: { type: Number, default: 10000, min: 0, max: 100000 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Profile", profileSchema);
