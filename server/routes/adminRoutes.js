const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const Profile = require("../models/Profile");
const FoodLog = require("../models/FoodLog");
const ActivityLog = require("../models/ActivityLog");
const { deleteUserAndData } = require("../services/userData");
const { auth, requireAdmin } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { AppError } = require("../middleware/errorHandler");
const { paginationSchema } = require("../validators");

const router = express.Router();
router.use(auth, requireAdmin);

const pageOf = (req, defaultLimit) => {
  const { limit = defaultLimit, page = 1 } = req.validatedQuery || {};
  return { limit, page, skip: (page - 1) * limit };
};

router.get("/dashboard-stats", async (_req, res) => {
  const [userCount, foodLogCount, activityCount, goalStats] = await Promise.all([
    User.estimatedDocumentCount(),
    FoodLog.estimatedDocumentCount(),
    ActivityLog.estimatedDocumentCount(),
    Profile.aggregate([{ $group: { _id: "$goal", count: { $sum: 1 } } }]),
  ]);
  res.json({ success: true, stats: { userCount, foodLogCount, activityCount, goalStats } });
});

router.get("/users", validate(paginationSchema, "query"), async (req, res) => {
  const { limit, page, skip } = pageOf(req, 100);
  const [total, users] = await Promise.all([
    User.estimatedDocumentCount(),
    User.aggregate([
      { $sort: { createdAt: -1 } },
      { $skip: skip },
      { $limit: limit },
      { $lookup: { from: "profiles", localField: "_id", foreignField: "userId", as: "physicalData" } },
      { $addFields: { physicalData: { $arrayElemAt: ["$physicalData", 0] } } },
      // Never send password hashes - not even to admins.
      { $project: { password: 0, __v: 0, "physicalData.__v": 0 } },
    ]),
  ]);
  res.json({ success: true, total, page, pages: Math.ceil(total / limit), users });
});

const listLogs = (Model) => async (req, res) => {
  const { limit, page, skip } = pageOf(req, 200);
  const [total, logs] = await Promise.all([
    Model.estimatedDocumentCount(),
    Model.find({}).sort({ createdAt: -1 }).skip(skip).limit(limit).populate("userId", "name email").lean(),
  ]);
  res.json({ success: true, total, page, pages: Math.ceil(total / limit), logs });
};

router.get("/food-logs", validate(paginationSchema, "query"), listLogs(FoodLog));
router.get("/activity-logs", validate(paginationSchema, "query"), listLogs(ActivityLog));

router.delete("/users/:id", async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new AppError(400, "Invalid id");
  if (id === req.user.id) throw new AppError(400, "You cannot delete your own admin account");

  // Removes the user and everything that belonged to them, so no orphaned data is left behind.
  if (!(await deleteUserAndData(id))) throw new AppError(404, "User not found");
  res.json({ success: true, message: "User deleted successfully" });
});

module.exports = router;
