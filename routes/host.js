const express = require("express");
const host = require("../controllers/host");
const { isLoggedIn, isGuest, isHost } = require("../middleware/auth");

const router = express.Router();

router.use(isLoggedIn);

// Guests who want to become hosts
router.get("/register", isGuest, host.registerForm);
router.post("/register", isGuest, host.register);

// Hosts. Creating, editing and deleting listings is in routes/listings.js.
router.get("/dashboard", isHost, host.dashboard);
router.get("/listings", isHost, host.listings);

module.exports = router;
