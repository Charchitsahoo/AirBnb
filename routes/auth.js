const express = require("express");
const auth = require("../controllers/auth");
const { isLoggedIn, isLoggedOut } = require("../middleware/auth");

const router = express.Router();

router.get("/register", isLoggedOut, auth.registerForm);
router.post("/register", isLoggedOut, auth.register);
router.get("/login", isLoggedOut, auth.loginForm);
router.post("/login", isLoggedOut, auth.login);
router.post("/logout", isLoggedIn, auth.logout);

module.exports = router;
