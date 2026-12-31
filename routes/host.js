const express = require("express");
const bookings = require("../controllers/bookings");
const host = require("../controllers/host");
const payments = require("../controllers/payments");
const { isLoggedIn, isHost } = require("../middleware/auth");
const { limitPayments } = require("../middleware/rateLimits");

const router = express.Router();

// Everyone. The React site links to this address too.
router.get("/register", host.about);

router.use(isLoggedIn);

// Hosts. Creating, editing and deleting listings is in routes/listings.js.
router.get("/dashboard", isHost, host.dashboard);
router.get("/listings", isHost, host.listings);

// Bookings of the host's places
router.get("/bookings", isHost, bookings.hostBookings);
router.post("/bookings/:id/confirm", isHost, bookings.confirm);
router.post("/bookings/:id/reject", isHost, bookings.reject);
router.post("/bookings/:id/refund", isHost, limitPayments, payments.refund);

module.exports = router;
