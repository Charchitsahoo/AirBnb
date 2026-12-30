// Messages that Razorpay sends to this server. They also arrive if the guest closed the browser
// right after paying. Any answer other than 2xx makes Razorpay send the message again later.
const crypto = require("crypto");
const { isRazorpayReady } = require("../config/razorpay");
const Booking = require("../models/booking");
const WebhookEvent = require("../models/webhookEvent");
const AppError = require("../utils/AppError");
const {
  markFailed,
  matchesBooking,
  recordRefund,
  refundLatePayment,
  settlePayment,
} = require("../utils/payments");
const { isWebhookSignature } = require("../utils/razorpayApi");

// The body, if it really is a message from Razorpay
function readMessage(req) {
  const isGenuine =
    Buffer.isBuffer(req.body) && isWebhookSignature(req.body, req.get("X-Razorpay-Signature"));
  if (!isGenuine) throw new AppError(400, "The signature is wrong");
  try {
    return JSON.parse(req.body);
  } catch {
    throw new AppError(400, "This isn't JSON");
  }
}

const findByOrder = (orderId) => Booking.findOne({ "payment.razorpayOrderId": orderId });

async function paymentCaptured({ payment }) {
  const booking = await findByOrder(payment.order_id);
  // Orders that aren't ours, for example from another website with the same Razorpay account
  if (!booking || !matchesBooking(booking, payment)) return;
  try {
    await refundLatePayment(await settlePayment(booking, payment));
  } catch (err) {
    // Asking again wouldn't help if Razorpay said no, for example because the account is empty.
    // The guest then sees a button on the page of the booking to ask for the money again.
    if (!err.wasRefused) throw err;
  }
}

async function paymentFailed({ payment }) {
  await markFailed(payment.order_id);
}

async function refundChanged({ refund, payment }) {
  if (payment && !payment.captured) return; // Razorpay returned money that we never collected
  const isKnown = await recordRefund(refund);
  // It overtook the message about its payment, so ask for it again later
  if (!isKnown && payment && (await findByOrder(payment.order_id))) {
    throw new AppError(503, "The payment of this refund isn't known yet");
  }
}

const HANDLERS = {
  "payment.captured": paymentCaptured,
  "order.paid": paymentCaptured,
  "payment.failed": paymentFailed,
  "refund.created": refundChanged,
  "refund.processed": refundChanged,
  "refund.failed": refundChanged,
};

// POST /webhooks/razorpay. The body is still raw, because the signature is about every single byte.
async function razorpay(req, res) {
  if (!isRazorpayReady) throw new AppError(503, "Payments aren't set up on this website");
  const { event, payload } = readMessage(req);
  const eventId =
    req.get("X-Razorpay-Event-Id") || crypto.createHash("sha256").update(req.body).digest("hex");
  if (await WebhookEvent.exists({ _id: eventId })) return res.json({ status: "seen before" });

  // From { payment: { entity: {...} } } to { payment: {...} }
  const details = Object.fromEntries(
    Object.entries(payload || {}).map(([name, value]) => [name, value.entity])
  );
  await HANDLERS[event]?.(details);

  // Only now, so that a message isn't lost if something went wrong. If the same one arrives twice
  // at once, both are handled, which changes nothing: see utils/payments.js.
  await WebhookEvent.updateOne({ _id: eventId }, { type: event }, { upsert: true });
  res.json({ status: "ok" });
}

module.exports = { razorpay };
