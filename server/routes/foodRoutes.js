const config = require("../config");
const FoodLog = require("../models/FoodLog");
const createLogRouter = require("./logRouter");
const { foodSchema } = require("../validators");
const { todayInTz } = require("../utils/dates");

module.exports = createLogRouter({
  Model: FoodLog,
  schema: foodSchema,
  label: "Food",
  build: (req) => ({
    userId: req.user.id,
    name: req.body.name,
    calories: req.body.calories,
    mealType: req.body.mealType,
    source: req.body.source || "manual",
    date: req.body.date || todayInTz(config.timezone),
  }),
});
