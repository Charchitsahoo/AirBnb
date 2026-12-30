const express = require("express");
const bookings = require("../controllers/bookings");
const payments = require("../controllers/payments");
const { isLoggedIn } = require("../middleware/auth");
const { limitPayments } = require("../middleware/rateLimits");
const { allowCheckout } = require("../middleware/security");

const router = express.Router();

router.use(isLoggedIn);

// The guest's own bookings. Making one is in routes/listings.js, answering one in routes/host.js.
router.get("/", bookings.guestBookings);
router.get("/payments", payments.history); // must come before "/:id"
router.post("/:id/cancel", bookings.cancel);

// Paying for one
router.get("/:id/pay", allowCheckout, payments.payPage);
router.post("/:id/pay/order", limitPayments, payments.createOrder);
router.post("/:id/pay/verify", limitPayments, payments.verify);
router.post("/:id/pay/check", limitPayments, payments.check);
router.get("/:id/pay/success", payments.successPage);
router.get("/:id/pay/failed", payments.failedPage);

// For both the guest and the host of the booking
router.get("/:id", bookings.show);

module.exports = router;
