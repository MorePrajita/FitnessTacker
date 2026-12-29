const mongoose = require("mongoose");

const foodLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    calories: { type: Number, required: true, min: 1, max: 5000 },
    mealType: { type: String, required: true, enum: ["breakfast", "lunch", "dinner", "snack"] },
    // The user's LOCAL calendar day (YYYY-MM-DD). All charts group by this field.
    date: { type: String, required: true },
    source: { type: String, enum: ["manual", "ai"], default: "manual" },
  },
  { timestamps: true }
);

// Every list/aggregate query filters by user + date range, so this index serves them all.
foodLogSchema.index({ userId: 1, date: -1 });

module.exports = mongoose.model("FoodLog", foodLogSchema);
