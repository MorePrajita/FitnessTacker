const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    duration: { type: Number, required: true, min: 1, max: 600 }, // minutes
    caloriesBurned: { type: Number, required: true, min: 1, max: 5000 },
    date: { type: String, required: true }, // user's LOCAL calendar day, YYYY-MM-DD
  },
  { timestamps: true, collection: "activitylogs" }
);

activitySchema.index({ userId: 1, date: -1 });

module.exports = mongoose.model("Activity", activitySchema);
