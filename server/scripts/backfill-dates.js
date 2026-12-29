/**
 * One-time migration for data created BEFORE this version.
 * Old food/activity entries had no (or UTC-based) calendar `date`. This sets it from
 * the entry's timestamp in APP_TIMEZONE (default Asia/Kolkata) so old data shows up in
 * charts. Safe to re-run: it only touches documents that have no `date`.
 *
 *     npm run backfill:dates
 */
const mongoose = require("mongoose");
const config = require("../config");
const FoodLog = require("../models/FoodLog");
const ActivityLog = require("../models/ActivityLog");
const { todayInTz } = require("../utils/dates");

const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: config.timezone, year: "numeric", month: "2-digit", day: "2-digit" });

async function backfill(Model, name) {
  const cursor = Model.collection.find({ $or: [{ date: { $exists: false } }, { date: null }, { date: "" }] }, { projection: { createdAt: 1 } });
  let ops = [];
  let fixed = 0;
  for await (const doc of cursor) {
    const d = doc.createdAt ? fmt.format(new Date(doc.createdAt)) : todayInTz(config.timezone);
    ops.push({ updateOne: { filter: { _id: doc._id }, update: { $set: { date: d } } } });
    if (ops.length === 1000) { await Model.collection.bulkWrite(ops); fixed += ops.length; ops = []; }
  }
  if (ops.length) { await Model.collection.bulkWrite(ops); fixed += ops.length; }
  console.log(`${name}: fixed ${fixed} document(s)`);
}

async function main() {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
  await backfill(FoodLog, "Food logs");
  await backfill(ActivityLog, "Activity logs");
  await mongoose.disconnect();
  console.log("✅ Done");
}
main().catch((e) => { console.error("❌", e.message); process.exit(1); });
