const config = require("../config");
const ActivityLog = require("../models/ActivityLog");
const createLogRouter = require("./logRouter");
const { activitySchema } = require("../validators");
const { todayInTz } = require("../utils/dates");

module.exports = createLogRouter({
  Model: ActivityLog,
  schema: activitySchema,
  label: "Activity",
  build: (req) => ({
    userId: req.user.id,
    name: req.body.name,
    duration: req.body.duration,
    caloriesBurned: req.body.caloriesBurned,
    date: req.body.date || todayInTz(config.timezone),
  }),
});
