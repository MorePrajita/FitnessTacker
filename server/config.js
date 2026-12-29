// Central configuration. Reads environment variables ONCE and validates them,
// so a bad deployment fails loudly at startup instead of misbehaving later.
require("dotenv").config({ quiet: true });

const env = process.env.NODE_ENV || "development";
const isProd = env === "production";
const isTest = env === "test";

function fail(message) {
  console.error(`\n❌ Configuration error: ${message}\n`);
  process.exit(1);
}

// ---- JWT secret -----------------------------------------------------------
let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (isProd) fail("JWT_SECRET is required in production. Use a long random string.");
  jwtSecret = "dev-only-insecure-secret-do-not-use-in-production";
  if (!isTest) console.warn("⚠️  JWT_SECRET not set - using an insecure development secret.");
} else if (isProd && jwtSecret.length < 24) {
  fail("JWT_SECRET must be at least 24 characters in production.");
}

// ---- Database -------------------------------------------------------------
const mongoUri = process.env.MONGO_URI || (isProd ? "" : "mongodb://127.0.0.1:27017/fitness");
if (!mongoUri) fail("MONGO_URI is required in production (e.g. a MongoDB Atlas connection string).");

// ---- CORS -----------------------------------------------------------------
// CLIENT_URL can hold several origins separated by commas,
// e.g. "https://fittrack.vercel.app,https://www.mydomain.com"
const clientOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((s) => s.trim().replace(/\/$/, ""))
  .filter(Boolean);
if (!isProd) clientOrigins.push("http://localhost:5173", "http://127.0.0.1:5173");
if (isProd && clientOrigins.length === 0) {
  fail("CLIENT_URL is required in production (the URL of your deployed frontend).");
}

// ---- AI (optional) --------------------------------------------------------
const geminiKey = process.env.GEMINI_API_KEY || "";
const anthropicKey = process.env.ANTHROPIC_API_KEY || "";
let aiProvider = (process.env.AI_PROVIDER || "").toLowerCase();
if (!aiProvider) aiProvider = geminiKey ? "gemini" : anthropicKey ? "anthropic" : "";

module.exports = {
  env,
  isProd,
  isTest,
  port: Number(process.env.PORT) || 5000,
  mongoUri,
  mongoPoolSize: Number(process.env.MONGO_POOL_SIZE) || 20,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  clientOrigins,
  // Used only when the browser does not tell us its local date.
  timezone: process.env.APP_TIMEZONE || "Asia/Kolkata",
  // When true, the demo account (demo@fittrack.app) is rebuilt with fresh dates on every server start.
  seedDemoOnStart: process.env.SEED_DEMO_ON_START === "true",
  rateLimit: {
    disabled: process.env.RATE_LIMIT_DISABLED === "true",
    globalPerMinute: Number(process.env.RATE_LIMIT_PER_MINUTE) || 300,
    authPer15Min: Number(process.env.AUTH_RATE_LIMIT) || 30,
    aiPerHour: Number(process.env.AI_RATE_LIMIT) || 15,
  },
  ai: {
    provider: aiProvider, // "gemini" | "anthropic" | ""
    geminiKey,
    // Model names change often - override in .env if the default is retired.
    geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash",
    anthropicKey,
    anthropicModel: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
    timeoutMs: Number(process.env.AI_TIMEOUT_MS) || 25000,
  },
};
