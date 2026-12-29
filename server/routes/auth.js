const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Profile = require("../models/Profile");
const { auth, signToken } = require("../middleware/auth");
const validate = require("../middleware/validate");
const { authLimiter } = require("../middleware/rateLimit");
const { registerSchema, loginSchema, deleteAccountSchema } = require("../validators");
const { AppError } = require("../middleware/errorHandler");
const { deleteUserAndData } = require("../services/userData");

const router = express.Router();

// Compared against when the email is unknown, so "no such user" and
// "wrong password" take the same time (prevents account enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

const publicUser = (user, onboardingCompleted) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  role: user.isAdmin ? "admin" : "user",
  isAdmin: !!user.isAdmin,
  onboardingCompleted,
});

router.post("/register", authLimiter, validate(registerSchema), async (req, res) => {
  const { name, email, password } = req.body;

  if (await User.exists({ email })) {
    return res.status(409).json({ success: false, message: "An account with this email already exists" });
  }
  const hash = await bcrypt.hash(password, 10);
  // A duplicate-key race (two sign-ups at once) is turned into a 409 by the error handler.
  const user = await User.create({ name, email, password: hash });

  res.status(201).json({ success: true, token: signToken(user), user: publicUser(user, false) });
});

router.post("/login", authLimiter, validate(loginSchema), async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select("+password");
  const ok = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
  if (!user || !ok) {
    return res.status(401).json({ success: false, message: "Incorrect email or password" });
  }
  const hasProfile = !!(await Profile.exists({ userId: user._id }));
  res.json({ success: true, token: signToken(user), user: publicUser(user, hasProfile) });
});

// Lets the frontend confirm a stored token is still valid when the app loads.
router.get("/me", auth, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(401).json({ success: false, message: "Account no longer exists" });
  const hasProfile = !!(await Profile.exists({ userId: user._id }));
  res.json({ success: true, user: publicUser(user, hasProfile) });
});

// Self-service account deletion (password required so a stolen token alone can't wipe an account).
router.delete("/me", auth, validate(deleteAccountSchema), async (req, res) => {
  const user = await User.findById(req.user.id).select("+password");
  if (!user) throw new AppError(401, "Account no longer exists");
  if (user.isAdmin) throw new AppError(400, "Admin accounts can't be deleted here. Remove admin rights first.");
  if (!(await bcrypt.compare(req.body.password, user.password))) throw new AppError(403, "Incorrect password");
  await deleteUserAndData(user._id);
  res.json({ success: true, message: "Your account and all your data have been deleted" });
});

module.exports = router;
