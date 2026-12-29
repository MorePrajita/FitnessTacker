const jwt = require("jsonwebtoken");
const config = require("../config");
const User = require("../models/User");

/** Verifies the Bearer token and sets req.user = { id, role }. */
function auth(req, res, next) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    return res.status(401).json({ success: false, message: "Please log in to continue" });
  }
  try {
    const decoded = jwt.verify(header.slice(7), config.jwtSecret, { algorithms: ["HS256"] });
    // Older tokens used "userId" instead of "id" - keep accepting them.
    const id = decoded.id || decoded.userId;
    if (!id) throw new Error("Token has no user id");
    req.user = { id: String(id), role: decoded.role || "user" };
    next();
  } catch (err) {
    const message =
      err.name === "TokenExpiredError"
        ? "Your session has expired. Please log in again"
        : "Invalid login session. Please log in again";
    res.status(401).json({ success: false, message });
  }
}

/**
 * Admin gate. Checks the DATABASE (not just the token) so a deleted or
 * demoted admin loses access immediately instead of when the token expires.
 */
async function requireAdmin(req, res, next) {
  const user = await User.findById(req.user.id).select("isAdmin").lean();
  if (!user) {
    return res.status(401).json({ success: false, message: "Account no longer exists" });
  }
  if (!user.isAdmin) {
    return res.status(403).json({ success: false, message: "Admins only" });
  }
  next();
}

function signToken(user) {
  return jwt.sign(
    { id: String(user._id), role: user.isAdmin ? "admin" : "user" },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn, algorithm: "HS256" }
  );
}

module.exports = { auth, requireAdmin, signToken };
