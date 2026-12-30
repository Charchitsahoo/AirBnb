// Connects to Razorpay, which takes the payments. The two secrets stay on the server.
const Razorpay = require("razorpay");
const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET } = require("./env");

// Without all three settings the site still works, and guests send booking requests without paying
const isRazorpayReady = Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET && RAZORPAY_WEBHOOK_SECRET);

const razorpay = isRazorpayReady
  ? new Razorpay({ key_id: RAZORPAY_KEY_ID, key_secret: RAZORPAY_KEY_SECRET })
  : null;

// Test keys never move real money
const isTestMode = isRazorpayReady && RAZORPAY_KEY_ID.startsWith("rzp_test_");

module.exports = { razorpay, isRazorpayReady, isTestMode };
