// Every request to Razorpay goes through here. https://razorpay.com/docs/api/
const crypto = require("crypto");
const {
  validatePaymentVerification,
  validateWebhookSignature,
} = require("razorpay/dist/utils/razorpay-utils");
const { razorpay } = require("../config/razorpay");
const { RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET } = require("../config/env");
const AppError = require("./AppError");
const { HOLD_MINUTES, GRACE_MINUTES } = require("./paymentRules");

const TIMEOUT = 10 * 1000; // the SDK would wait forever

// Turns every failure into one kind of error. "wasRefused" means that Razorpay surely did nothing.
// Otherwise we can't know, for example if the connection was lost.
async function ask(request) {
  let timer;
  const tooSlow = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error("no answer in time")), TIMEOUT);
  });
  try {
    return await Promise.race([request(), tooSlow]);
  } catch (err) {
    // The SDK throws a plain object with a statusCode, or a TypeError if there was no answer
    const reason = err.error?.description || err.message || "unknown";
    console.error("Razorpay request failed:", JSON.stringify([err.statusCode, reason]));
    const error = new AppError(502, "We couldn't reach the payment service. Please try again in a moment.");
    throw Object.assign(error, { wasRefused: err.statusCode === 400, reason });
  } finally {
    clearTimeout(timer);
  }
}

function createOrder(booking) {
  return ask(() =>
    razorpay.orders.create({
      amount: booking.payment.amount,
      currency: booking.payment.currency,
      receipt: `${booking.id}-${crypto.randomBytes(4).toString("hex")}`, // must be different every time
      notes: { bookingId: booking.id },
      // If the bank only answers after the dates are free again, Razorpay returns the money by itself
      payment: {
        capture: "automatic",
        capture_options: {
          automatic_expiry_period: HOLD_MINUTES + GRACE_MINUTES,
          manual_expiry_period: HOLD_MINUTES + GRACE_MINUTES,
          refund_speed: "normal",
        },
      },
    })
  );
}

const fetchPayment = (paymentId) => ask(() => razorpay.payments.fetch(paymentId));

// All tries to pay an order, including the ones that failed
const fetchOrderPayments = async (orderId) =>
  (await ask(() => razorpay.orders.fetchPayments(orderId))).items;

const capturePayment = (paymentId, { amount, currency }) =>
  ask(() => razorpay.payments.capture(paymentId, amount, currency));

const createRefund = (paymentId, { amount, receipt }) =>
  ask(() => razorpay.payments.refund(paymentId, { amount, receipt, speed: "normal" }));

const fetchRefunds = async (paymentId) =>
  (await ask(() => razorpay.payments.fetchMultipleRefund(paymentId, { count: 100 }))).items;

// Both signatures can only be made with a secret that Razorpay and this server know
const isPaymentSignature = (orderId, paymentId, signature) =>
  validatePaymentVerification(
    { order_id: orderId, payment_id: paymentId },
    signature,
    RAZORPAY_KEY_SECRET
  );

const isWebhookSignature = (rawBody, signature) =>
  validateWebhookSignature(rawBody, signature || "", RAZORPAY_WEBHOOK_SECRET);

module.exports = {
  createOrder,
  fetchPayment,
  fetchOrderPayments,
  capturePayment,
  createRefund,
  fetchRefunds,
  isPaymentSignature,
  isWebhookSignature,
};
