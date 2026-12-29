// Shared test setup. Tests talk to a REAL MongoDB (default: local, database "fittrack_test").
// Override with MONGO_URI_TEST=... (e.g. an Atlas test cluster). The database is wiped between files.
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-test-secret-test-secret-1234";
if (process.env.RATE_LIMIT_DISABLED === undefined) process.env.RATE_LIMIT_DISABLED = "true";

const mongoose = require("mongoose");
const request = require("supertest");

const TEST_URI = process.env.MONGO_URI_TEST || "mongodb://127.0.0.1:27017/fittrack_test";
const app = require("../app");

async function connect() {
  await mongoose.connect(TEST_URI);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

async function disconnect() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

let counter = 0;
async function registerUser(overrides = {}) {
  const email = `user${++counter}_${Date.now()}@test.com`;
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name: "Test User", email, password: "password123", ...overrides });
  if (res.status !== 201) throw new Error(`registerUser failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.token, user: res.body.user, email, headers: { Authorization: `Bearer ${res.body.token}` } };
}

async function makeAdmin(userId) {
  await mongoose.model("User").updateOne({ _id: userId }, { $set: { isAdmin: true } });
}

const onboard = (u, extra = {}) =>
  request(app).post("/api/profile").set(u.headers).send({ age: 22, weight: 70, height: 175, gender: "male", goal: "lose", dailyCalorieIntake: 1800, dailyCalorieBurn: 500, targetSteps: 8000, ...extra });

module.exports = { app, request, mongoose, connect, disconnect, registerUser, makeAdmin, onboard };
