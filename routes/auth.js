const express = require("express");
const { isGoogleReady } = require("../config/google");
const auth = require("../controllers/auth");
const googleAuth = require("../controllers/googleAuth");
const { isLoggedIn, isLoggedOut } = require("../middleware/auth");
const { limitLogins, limitRegistrations } = require("../middleware/rateLimits");
const AppError = require("../utils/AppError");

const router = express.Router();

router.get("/register", isLoggedOut, auth.registerForm);
router.post("/register", isLoggedOut, limitRegistrations, auth.register);
router.get("/login", isLoggedOut, auth.loginForm);
router.post("/login", isLoggedOut, limitLogins, auth.login);
router.post("/logout", isLoggedIn, auth.logout);

// Continue with Google
function requireGoogle(req, res, next) {
  if (!isGoogleReady) throw new AppError(503, "Google sign-in isn't set up on this website yet.");
  next();
}
router.get("/auth/google", requireGoogle, isLoggedOut, googleAuth.start);
router.get("/auth/google/callback", requireGoogle, isLoggedOut, googleAuth.callback);

module.exports = router;
