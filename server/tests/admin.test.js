const { app, request, mongoose, connect, disconnect, registerUser, makeAdmin, onboard } = require("./helpers");
const test = require("node:test");
const assert = require("node:assert/strict");

test.before(connect);
test.after(disconnect);

test("admin routes: normal users get 403, admins get through", async () => {
  const user = await registerUser();
  const admin = await registerUser();
  await makeAdmin(admin.user.id);

  for (const path of ["/api/admin/users", "/api/admin/dashboard-stats", "/api/admin/food-logs", "/api/admin/activity-logs"]) {
    assert.equal((await request(app).get(path).set(user.headers)).status, 403, path);
    assert.equal((await request(app).get(path).set(admin.headers)).status, 200, path);
  }
});

test("SECURITY: admin user list never contains password hashes (original leaked them)", async () => {
  const admin = await registerUser();
  await makeAdmin(admin.user.id);
  const member = await registerUser();
  await onboard(member);
  const res = await request(app).get("/api/admin/users").set(admin.headers);
  assert.ok(res.body.users.length >= 2);
  assert.doesNotMatch(JSON.stringify(res.body), /\$2[aby]\$/); // bcrypt hash prefix
  for (const u of res.body.users) assert.equal(u.password, undefined);
  const row = res.body.users.find((u) => u._id === member.user.id);
  assert.equal(row.physicalData.age, 22); // profile joined in, as the admin UI expects
});

test("admin users list is paginated", async () => {
  const admin = await registerUser();
  await makeAdmin(admin.user.id);
  await registerUser();
  await registerUser();
  const page1 = await request(app).get("/api/admin/users?limit=2&page=1").set(admin.headers);
  const page2 = await request(app).get("/api/admin/users?limit=2&page=2").set(admin.headers);
  assert.equal(page1.body.users.length, 2);
  assert.ok(page2.body.users.length >= 1);
  assert.notEqual(page1.body.users[0]._id, page2.body.users[0]._id);
  assert.ok(page1.body.pages >= 2);
  assert.equal((await request(app).get("/api/admin/users?limit=5000").set(admin.headers)).status, 400);
});

test("admin logs include the user's name/email (what the admin tables render)", async () => {
  const admin = await registerUser();
  await makeAdmin(admin.user.id);
  const u = await registerUser({ name: "Visible Name" });
  await request(app).post("/api/food-log").set(u.headers).send({ name: "Samosa", calories: 260, mealType: "snack" });
  await request(app).post("/api/activity-logs").set(u.headers).send({ name: "Cycle", duration: 30, caloriesBurned: 200 });
  const food = await request(app).get("/api/admin/food-logs").set(admin.headers);
  const act = await request(app).get("/api/admin/activity-logs").set(admin.headers);
  assert.equal(food.body.logs[0].userId.name, "Visible Name");
  assert.equal(act.body.logs[0].userId.email, u.email);
});

test("dashboard stats count users, logs and goals", async () => {
  const admin = await registerUser();
  await makeAdmin(admin.user.id);
  const u = await registerUser();
  await onboard(u, { goal: "lose" });
  const res = await request(app).get("/api/admin/dashboard-stats").set(admin.headers);
  assert.ok(res.body.stats.userCount >= 2);
  assert.ok(res.body.stats.goalStats.some((g) => g._id === "lose"));
});

test("deleting a user also deletes ALL their data (no orphans)", async () => {
  const admin = await registerUser();
  await makeAdmin(admin.user.id);
  const u = await registerUser();
  await onboard(u);
  await request(app).post("/api/food-log").set(u.headers).send({ name: "x", calories: 100, mealType: "lunch" });
  await request(app).post("/api/activity-logs").set(u.headers).send({ name: "x", duration: 10, caloriesBurned: 50 });

  const res = await request(app).delete(`/api/admin/users/${u.user.id}`).set(admin.headers);
  assert.equal(res.status, 200);
  const count = async (m) => mongoose.model(m).countDocuments({ userId: u.user.id });
  assert.equal(await count("Profile"), 0);
  assert.equal(await count("FoodLog"), 0);
  assert.equal(await count("Activity"), 0);
  assert.equal(await count("WeightLog"), 0);
  assert.equal(await mongoose.model("User").countDocuments({ _id: u.user.id }), 0);
});

test("admin can't delete themselves; bad ids and unknown users are handled", async () => {
  const admin = await registerUser();
  await makeAdmin(admin.user.id);
  assert.equal((await request(app).delete(`/api/admin/users/${admin.user.id}`).set(admin.headers)).status, 400);
  assert.equal((await request(app).delete("/api/admin/users/nope").set(admin.headers)).status, 400);
  assert.equal((await request(app).delete(`/api/admin/users/${new mongoose.Types.ObjectId()}`).set(admin.headers)).status, 404);
});

test("a demoted admin loses access immediately (DB is checked, not just the token)", async () => {
  const admin = await registerUser();
  await makeAdmin(admin.user.id);
  assert.equal((await request(app).get("/api/admin/users").set(admin.headers)).status, 200);
  await mongoose.model("User").updateOne({ _id: admin.user.id }, { $set: { isAdmin: false } });
  assert.equal((await request(app).get("/api/admin/users").set(admin.headers)).status, 403);
});
