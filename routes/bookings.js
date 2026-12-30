const express = require("express");
const bookings = require("../controllers/bookings");
const { isLoggedIn } = require("../middleware/auth");

const router = express.Router();

router.use(isLoggedIn);

// The guest's own bookings. Making one is in routes/listings.js, answering one in routes/host.js.
router.get("/", bookings.guestBookings);
router.post("/:id/cancel", bookings.cancel);

// For both the guest and the host of the booking
router.get("/:id", bookings.show);

module.exports = router;
