// Paying for a booking with Razorpay, and refunds. The browser only tells us that something
// happened. What counts is Razorpay's signature, and what Razorpay itself says about the payment.
const { isTestMode } = require("../config/razorpay");
const { RAZORPAY_KEY_ID } = require("../config/env");
const Booking = require("../models/booking");
const AppError = require("../utils/AppError");
const getPage = require("../utils/getPage");
const { parseSearch } = require("../utils/listingSearch");
const { toPaise } = require("../utils/paymentRules");
const {
  acceptPayment,
  findMissedPayment,
  refundLatePayment,
  sendRefund,
  startRefund,
} = require("../utils/payments");
const { PUBLIC_USER_FIELDS } = require("../utils/profileRules");
const razorpayApi = require("../utils/razorpayApi");
const toText = require("../utils/toText");
const { findBooking } = require("./bookings");

const WITH_DETAILS = [{ path: "listing" }, { path: "host", select: PUBLIC_USER_FIELDS }];
const NEWEST_PAYMENT_FIRST = { "payment.paidAt": -1, _id: -1 };

// Loads a booking for the guest who has to pay it. For everyone else it doesn't exist.
async function findOwnBooking(req) {
  const { booking, isGuest } = await findBooking(req);
  if (!isGuest || !booking.payment) throw new AppError(404, "Booking not found");
  return booking;
}

const isConfirmed = (booking) =>
  Boolean(booking.payment.paidAt) && ["confirmed", "completed"].includes(booking.status);

// Where a guest belongs after we heard from Razorpay
function getResultUrl(booking) {
  return `/bookings/${booking.id}/pay/${isConfirmed(booking) ? "success" : "failed"}`;
}

// If the refund doesn't work now, Razorpay's messages about the payment make us try again
async function finish(booking) {
  try {
    await refundLatePayment(booking);
  } catch (err) {
    console.error("The refund of a late payment has to wait:", booking.id, err.reason || err.message);
  }
  return getResultUrl(booking);
}

// ---------- Paying ----------

// GET /bookings/:id/pay
async function payPage(req, res) {
  await Booking.updateOldBookings();
  const booking = await findOwnBooking(req);
  if (!booking.canBePaid()) return res.redirect(303, getResultUrl(booking));

  await booking.populate(WITH_DETAILS);
  res.render("bookings/pay", {
    booking,
    isTestMode,
    secondsLeft: Math.floor((booking.holdExpiresAt - Date.now()) / 1000),
  });
}

// POST /bookings/:id/pay/order: gives the script what it needs to open Razorpay Checkout.
// A booking has one order, however often the guest tries, and Razorpay lets nobody pay an order twice.
async function createOrder(req, res) {
  let booking = await findOwnBooking(req);
  booking = await findMissedPayment(booking); // paid before, but the connection was lost?
  if (booking.payment.paidAt) return res.json({ redirect: await finish(booking) });

  // The dates are free as long as this booking holds them: MongoDB allows only one for each night
  await booking.populate("listing");
  if (!booking.canBePaid() || !booking.listing) {
    throw new AppError(409, "The time to pay is over, so your dates are no longer held. Please book again.");
  }

  if (!booking.payment.razorpayOrderId) {
    const order = await razorpayApi.createOrder(booking);
    // Only the first one counts if the button was pressed in two windows. Nobody can pay the other.
    await Booking.updateOne(
      { _id: booking._id, "payment.razorpayOrderId": { $exists: false } },
      { "payment.razorpayOrderId": order.id }
    );
    booking = await Booking.findById(booking._id).populate("listing");
  }

  const { amount, currency, razorpayOrderId } = booking.payment;
  const { displayName, email, phoneNumber } = req.user;
  res.json({
    checkout: {
      key: RAZORPAY_KEY_ID, // this one is public. The secret never leaves the server.
      order_id: razorpayOrderId,
      amount,
      currency,
      name: "Wanderlust",
      description: booking.listing.title,
      prefill: { name: displayName, email, contact: phoneNumber.replace(/[^\d+]/g, "") },
      timeout: Math.max(60, Math.floor((booking.holdExpiresAt - Date.now()) / 1000)), // in seconds
    },
  });
}

// POST /bookings/:id/pay/verify: the browser says that the guest has paid
async function verify(req, res) {
  const booking = await findOwnBooking(req);
  const orderId = toText(req.body?.razorpay_order_id);
  const paymentId = toText(req.body?.razorpay_payment_id);
  const signature = toText(req.body?.razorpay_signature);

  // The order must be the one we made for this booking, so nobody can use a payment twice
  const ours = booking.payment.razorpayOrderId;
  if (!ours || orderId !== ours || !razorpayApi.isPaymentSignature(ours, paymentId, signature)) {
    console.error("A payment could not be verified for booking", booking.id);
    throw new AppError(400, "We couldn't verify this payment, so your booking isn't confirmed.");
  }

  // The signature proves that it was paid, but not how much, so ask Razorpay
  const payment = await razorpayApi.fetchPayment(paymentId);
  const updated = await acceptPayment(booking, payment, signature);
  if (!updated.payment.paidAt) {
    throw new AppError(409, "Your payment isn't finished yet. Please check again in a moment.");
  }
  res.json({ redirect: await finish(updated) });
}

// POST /bookings/:id/pay/check: for guests who paid, but don't see it here
async function check(req, res) {
  const booking = await findMissedPayment(await findOwnBooking(req));
  const url = await finish(booking);
  res.redirect(303, booking.payment.paidAt ? url : `/bookings/${booking.id}?status=payment-missing`);
}

// GET /bookings/:id/pay/success
async function successPage(req, res) {
  const booking = await findOwnBooking(req);
  if (!isConfirmed(booking)) return res.redirect(303, `/bookings/${booking.id}`);
  await booking.populate(WITH_DETAILS);
  res.render("bookings/pay-success", { booking });
}

// GET /bookings/:id/pay/failed
async function failedPage(req, res) {
  const booking = await findOwnBooking(req);
  if (isConfirmed(booking)) return res.redirect(303, getResultUrl(booking));
  await booking.populate(WITH_DETAILS);
  res.render("bookings/pay-failed", { booking });
}

// GET /bookings/payments
async function history(req, res) {
  const { items, total, page, totalPages } = await getPage(Booking, {
    filter: { guest: req.user._id, "payment.paidAt": { $exists: true } },
    sort: NEWEST_PAYMENT_FIRST,
    requestedPage: parseSearch(req.query).page,
    populate: WITH_DETAILS,
  });
  const pageUrl = (number) => `/bookings/payments?page=${number}`;
  res.render("bookings/payments", {
    bookings: items,
    total,
    page,
    totalPages,
    previousUrl: page > 1 ? pageUrl(page - 1) : null,
    nextUrl: page < totalPages ? pageUrl(page + 1) : null,
  });
}

// ---------- Refunds ----------

// Reads an amount such as "1500" or "1500.50". Null if it isn't one.
function parseAmount(text) {
  return /^\d{1,9}(\.\d{1,2})?$/.test(text) ? toPaise(Number(text)) : null;
}

// POST /host/bookings/:id/refund: the host gives back all or part of the money, after the
// guest has cancelled
async function refund(req, res) {
  const { booking, isHost } = await findBooking(req);
  if (!isHost) throw new AppError(403, "Only the host of this place can refund this booking");
  const answer = (status) => res.redirect(303, `/bookings/${booking.id}?status=${status}`);
  const { payment } = booking;

  try {
    // First finish the one that got no answer
    if (payment?.unansweredRefund) {
      await sendRefund(booking, payment.unansweredRefund);
      return answer("refund-sent");
    }
    const amount = parseAmount(toText(req.body?.amount));
    if (!booking.canBeRefunded() || amount === null || amount < 100 || amount > payment.refundable) {
      return answer("refund-closed");
    }
    // What was refunded when the page was opened. Different after a double click.
    if (toText(req.body.shownRefunded) !== String(payment.refundRequested)) return answer("refund-closed");

    const isSent = await startRefund(booking, amount, req.user._id);
    return answer(isSent ? "refund-sent" : "refund-closed");
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    return answer(err.wasRefused ? "refund-failed" : "refund-waiting");
  }
}

module.exports = {
  payPage,
  createOrder,
  verify,
  check,
  successPage,
  failedPage,
  history,
  refund,
};
