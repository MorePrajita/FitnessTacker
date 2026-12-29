const config = require("./config");
const mongoose = require("mongoose");
const app = require("./app");

// Importing the models registers them so their indexes are created on startup.
const models = [
  require("./models/User"),
  require("./models/Profile"),
  require("./models/FoodLog"),
  require("./models/ActivityLog"),
  require("./models/WeightLog"),
];

async function start() {
  // Connect FIRST, then listen - so no request ever arrives before the database is ready.
  await mongoose.connect(config.mongoUri, {
    maxPoolSize: config.mongoPoolSize,
    serverSelectionTimeoutMS: 10000,
  });
  console.log("✅ MongoDB connected");
  await Promise.all(models.map((m) => m.init())); // make sure indexes exist

  if (config.seedDemoOnStart) {
    const demo = await require("./scripts/seed-demo").seedDemo();
    console.log(`🌱 Demo account refreshed (${demo.email}): ${demo.meals} meals, ${demo.workouts} workouts`);
  }

  const server = app.listen(config.port, () => {
    console.log(`🚀 FitTrack API listening on port ${config.port} (${config.env})`);
    if (config.ai.provider) console.log(`🤖 AI food recognition enabled (${config.ai.provider})`);
  });
  // Longer than the 60s idle timeout used by most proxies, so keep-alive connections aren't cut mid-request.
  server.keepAliveTimeout = 65 * 1000;
  server.headersTimeout = 66 * 1000;

  const shutdown = (signal) => {
    console.log(`\n${signal} received - shutting down gracefully`);
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref(); // force-exit if something hangs
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

process.on("unhandledRejection", (reason) => console.error("Unhandled promise rejection:", reason));

start().catch((err) => {
  console.error("❌ Failed to start server:", err.message);
  process.exit(1);
});
