// Builds the Express app WITHOUT starting a server, so tests can import it.
const express = require("express");
const helmet = require("helmet");
const compression = require("compression");
const cors = require("cors");
const mongoose = require("mongoose");
const config = require("./config");
const { globalLimiter } = require("./middleware/rateLimit");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();

app.set("trust proxy", 1); // behind Render/Vercel proxies: use the real client IP for rate limiting
app.disable("x-powered-by");

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(compression());
app.use(
  cors({
    origin(origin, cb) {
      // No Origin header = curl / server-to-server / health checks: allow.
      if (!origin || config.clientOrigins.includes(origin)) return cb(null, true);
      return cb(null, false); // browser will block the response
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 86400,
  })
);
app.use(express.json({ limit: "100kb" }));

// One-line request log (method, path, status, time). Never logs bodies or tokens.
if (!config.isTest) {
  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      if (req.path === "/api/health") return;
      console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl.split("?")[0]} ${res.statusCode} ${Date.now() - start}ms`);
    });
    next();
  });
}

app.get("/", (_req, res) => res.json({ name: "FitTrack API", status: "ok" }));

// Hosting platforms ping this to decide if the app is healthy.
app.get("/api/health", (_req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({ status: dbUp ? "ok" : "degraded", db: dbUp ? "connected" : "disconnected", uptime: Math.round(process.uptime()) });
});

app.use("/api", globalLimiter);

app.use("/api/auth", require("./routes/auth"));
app.use("/api/profile", require("./routes/profile"));
app.use("/api/food-log", require("./routes/foodRoutes"));
app.use("/api/activity-logs", require("./routes/activityRoutes"));
app.use("/api/reports", require("./routes/reports"));
app.use("/api/insights", require("./routes/insights"));
app.use("/api/ai", require("./routes/aiRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
