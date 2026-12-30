// What happens to a booking when money arrives or goes back. Used by the payment pages, by
// Razorpay's messages, and by refunds. Everything here can safely run twice, or at the same
// moment for the same booking: each change only happens if the one before it hasn't yet.
const Booking = require("../models/booking");
const Listing = require("../models/listing");
const { toDateText, today } = require("./dates");
const razorpayApi = require("./razorpayApi");

const DUPLICATE_KEY = 11000;
const UNPAID = ["pending", "failed"]; // a failed payment can be tried again

const logProblem = (text, details) => console.error(`Payment problem: ${text}`, JSON.stringify(details));

// ---------- Money that arrives ----------

function matchesBooking(booking, payment) {
  const { razorpayOrderId, amount, currency } = booking.payment;
  const matches =
    payment.order_id === razorpayOrderId && payment.amount === amount && payment.currency === currency;
  if (!matches) {
    logProblem("the order, amount or currency is wrong", { booking: booking.id, payment: payment.id });
  }
  return matches;
}

// False if nobody could stay there any more, even if the dates are still free
async function isStillPossible(booking) {
  const hasListing = await Listing.exists({ _id: booking.listing, owner: booking.host });
  return Boolean(hasListing) && toDateText(booking.checkIn) >= today();
}

// Saves a payment that Razorpay has collected, and confirms its booking. Only call this with a
// payment that comes from Razorpay itself, never with one from the browser.
async function settlePayment(booking, payment, signature) {
  const received = {
    "payment.paymentStatus": "paid",
    "payment.razorpayPaymentId": payment.id,
    "payment.paymentMethod": payment.method,
    "payment.paidAt": new Date(payment.created_at * 1000),
    ...(signature && { "payment.razorpaySignature": signature }),
  };
  const unpaid = { _id: booking._id, "payment.paymentStatus": { $in: UNPAID } };

  // A booking whose time ran out can still be saved if its dates are free. If they aren't,
  // MongoDB refuses: the unique index of the bookings allows one booking for each night.
  await Booking.releaseExpiredHolds({ listing: booking.listing });
  const statuses = (await isStillPossible(booking)) ? ["pending", "expired"] : ["pending"];
  try {
    const confirmed = await Booking.findOneAndUpdate(
      { ...unpaid, status: { $in: statuses } },
      { $set: { ...received, status: "confirmed" }, $unset: { holdExpiresAt: 1 } },
      { returnDocument: "after" }
    );
    if (confirmed) return confirmed;
  } catch (err) {
    if (err.code !== DUPLICATE_KEY) throw err;
  }

  // Too late, unless it was saved before
  await Booking.updateOne(unpaid, { $set: { ...received, "payment.mustRefund": true } });
  const current = await Booking.findById(booking._id);
  if (current.payment.razorpayPaymentId !== payment.id) {
    logProblem("a booking was paid twice", { booking: booking.id, payment: payment.id });
  }
  return current;
}

// Right after paying, the bank has sometimes only promised the money ("authorized"). We only
// collect it while the booking can be saved. Otherwise Razorpay returns it by itself.
async function collectPayment(booking, payment) {
  if (payment.status !== "authorized") return payment;
  const isFree =
    booking.status === "pending" ||
    (booking.status === "expired" &&
      (await isStillPossible(booking)) &&
      !(await Booking.findOverlap(booking.listing, booking.checkIn, booking.checkOut)));
  if (!isFree) return payment;

  try {
    return await razorpayApi.capturePayment(payment.id, booking.payment);
  } catch (err) {
    if (!err.wasRefused) throw err;
    return razorpayApi.fetchPayment(payment.id); // Razorpay collected it in the meantime
  }
}

// Collects and saves a payment. Returns the booking as it is afterwards.
async function acceptPayment(booking, payment, signature) {
  if (!matchesBooking(booking, payment)) return booking;
  const collected = await collectPayment(booking, payment);
  if (collected.status !== "captured") return Booking.findById(booking._id);
  return settlePayment(booking, collected, signature);
}

// Asks Razorpay if an order was paid, in case the answer never reached us
async function findMissedPayment(booking) {
  const { razorpayOrderId, paymentStatus } = booking.payment;
  if (!razorpayOrderId || !UNPAID.includes(paymentStatus)) return booking;

  const payments = await razorpayApi.fetchOrderPayments(razorpayOrderId);
  const payment =
    payments.find(({ status }) => status === "captured") ||
    payments.find(({ status }) => status === "authorized");
  return payment ? acceptPayment(booking, payment) : booking;
}

// Only a note for the guest. A payment that worked is never changed to failed, even if
// Razorpay's message about an earlier try arrives after it.
function markFailed(orderId) {
  return Booking.updateOne(
    { "payment.razorpayOrderId": orderId, "payment.paymentStatus": "pending" },
    { "payment.paymentStatus": "failed" }
  );
}

// ---------- Money that goes back ----------

// Saves what Razorpay says about a refund. Returns false if we don't know the payment.
// A refund that Razorpay refused has no id.
async function recordRefund({ id, payment_id: paymentId, receipt, amount, status }) {
  const booking = await Booking.findOne({ "payment.razorpayPaymentId": paymentId });
  if (!booking) return false;

  const { refunds } = booking.payment;
  const known =
    refunds.find(({ refundId }) => id && refundId === id) ||
    refunds.find((refund) => refund.status === "requested" && refund.receipt === receipt);
  if (!known) {
    // Someone made it in the Razorpay Dashboard
    await Booking.updateOne(
      { _id: booking._id, "payment.refunds.refundId": { $ne: id } },
      {
        $push: { "payment.refunds": { refundId: id, receipt: receipt || id, amount, status: "pending" } },
        $inc: { "payment.refundRequested": amount },
      }
    );
  }

  // From requested, to pending, to processed or failed. Never back, so it is counted once.
  const before = status === "pending" ? ["requested"] : ["requested", "pending"];
  const change = { $set: { "payment.refunds.$.status": status } };
  if (id) change.$set["payment.refunds.$.refundId"] = id;
  if (status === "processed") change.$inc = { "payment.refundedAmount": amount };
  if (status === "failed") change.$inc = { "payment.refundRequested": -amount };
  await Booking.updateOne(
    {
      _id: booking._id,
      "payment.refunds": {
        $elemMatch: { ...(known ? { _id: known._id } : { refundId: id }), status: { $in: before } },
      },
    },
    change
  );

  await Booking.updateOne(
    {
      _id: booking._id,
      "payment.paymentStatus": "paid",
      $expr: { $gte: ["$payment.refundedAmount", "$payment.amount"] },
    },
    { "payment.paymentStatus": "refunded" }
  );
  return true;
}

// Sends a refund that is already saved. If we never got an answer, it can be sent again:
// Razorpay refuses a receipt that it has seen, so the money can't go back twice.
async function sendRefund(booking, { receipt, amount }) {
  const { razorpayPaymentId: paymentId } = booking.payment;
  let refund;
  try {
    refund = await razorpayApi.createRefund(paymentId, { amount, receipt });
  } catch (err) {
    if (!err.wasRefused) throw err;
    refund = (await razorpayApi.fetchRefunds(paymentId)).find((made) => made.receipt === receipt);
    if (!refund) {
      await recordRefund({ payment_id: paymentId, receipt, amount, status: "failed" });
      throw err;
    }
  }
  await recordRefund(refund);
}

// Returns false if the payment changed in the meantime, for example after a double click
async function startRefund(booking, amount, requestedBy) {
  const { razorpayPaymentId, refunds, refundRequested, refundable } = booking.payment;
  if (amount > refundable) return false;

  const refund = { receipt: `${razorpayPaymentId}-${refunds.length + 1}`, amount, requestedBy };
  const result = await Booking.updateOne(
    {
      _id: booking._id,
      "payment.paymentStatus": "paid",
      "payment.refundRequested": refundRequested,
      "payment.refunds": { $size: refunds.length },
    },
    { $push: { "payment.refunds": refund }, $inc: { "payment.refundRequested": amount } }
  );
  if (result.modifiedCount === 0) return false;
  await sendRefund(booking, refund);
  return true;
}

// Gives back a payment that came too late. Does nothing for other bookings, or if it was done.
async function refundLatePayment(booking) {
  const { owesRefund, unansweredRefund, refundable } = booking.payment;
  if (!owesRefund) return;
  if (unansweredRefund) await sendRefund(booking, unansweredRefund);
  else await startRefund(booking, refundable);
}

module.exports = {
  acceptPayment,
  findMissedPayment,
  markFailed,
  matchesBooking,
  recordRefund,
  refundLatePayment,
  sendRefund,
  settlePayment,
  startRefund,
};
