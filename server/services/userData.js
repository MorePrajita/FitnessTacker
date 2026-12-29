const User = require("../models/User");
const Profile = require("../models/Profile");
const FoodLog = require("../models/FoodLog");
const ActivityLog = require("../models/ActivityLog");
const WeightLog = require("../models/WeightLog");

/** Delete a user AND everything that belongs to them (no orphaned rows). */
async function deleteUserAndData(userId) {
  const deleted = await User.findByIdAndDelete(userId);
  if (!deleted) return false;
  await Promise.all([
    FoodLog.deleteMany({ userId }),
    ActivityLog.deleteMany({ userId }),
    WeightLog.deleteMany({ userId }),
    Profile.deleteMany({ userId }),
  ]);
  return true;
}

module.exports = { deleteUserAndData };
