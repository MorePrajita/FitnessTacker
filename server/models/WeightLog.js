const mongoose = require("mongoose");

// One row per user per day. Powers the real weight-trend chart.
const weightLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true },
    weight: { type: Number, required: true, min: 20, max: 400 },
    bmi: { type: Number },
  },
  { timestamps: true }
);

weightLogSchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("WeightLog", weightLogSchema);
