/**
 * Promote an existing user to admin:
 *     npm run make-admin -- someone@example.com
 * (Run it with MONGO_URI pointing at your production database to create a live admin.)
 */
const mongoose = require("mongoose");
const config = require("../config");
const User = require("../models/User");

async function main() {
  const email = (process.argv[2] || "").trim().toLowerCase();
  if (!email) {
    console.error("Usage: npm run make-admin -- user@example.com");
    process.exit(1);
  }
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
  const res = await User.updateOne({ email }, { $set: { isAdmin: true } });
  if (res.matchedCount === 0) {
    console.error(`❌ No user with email ${email}. Register that account in the app first.`);
    process.exitCode = 1;
  } else {
    console.log(`✅ ${email} is now an admin. Log out and back in to see the Admin Panel.`);
  }
  await mongoose.disconnect();
}
main().catch((e) => { console.error("❌", e.message); process.exit(1); });
