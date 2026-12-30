// The payment of a booking, stored inside the booking. All amounts are in paise.
// Bookings made without paying online have no payment at all.
const { Schema } = require("mongoose");

const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"];

const amount = (options) => ({
    type: Number,
    validate: [Number.isInteger, "The amount must be in whole paise"],
    ...options,
});

const refundSchema = new Schema({
    receipt: { type: String, required: true }, // our own name for it. Razorpay never uses one twice.
    refundId: String, // Razorpay's name for it
    amount: amount({ required: true, min: 1 }),
    // "requested" until Razorpay answers, then "pending" until the money is really on its way
    status: { type: String, enum: ["requested", "pending", "processed", "failed"], default: "requested" },
    requestedBy: { type: Schema.Types.ObjectId, ref: "User" }, // nobody, if it was automatic
}, { timestamps: true });

const paymentSchema = new Schema({
    razorpayOrderId: String,
    razorpayPaymentId: String,
    razorpaySignature: { type: String, select: false },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "pending" },
    paymentMethod: String, // such as "card" or "upi"
    amount: amount({ required: true, immutable: true, min: 100 }),
    currency: { type: String, enum: ["INR"], default: "INR", immutable: true },
    paidAt: Date,

    // The money came after the booking was cancelled or the dates were gone, so it goes back
    mustRefund: Boolean,
    refundRequested: amount({ default: 0, min: 0 }), // asked for, so that it can't be refunded twice
    refundedAmount: amount({ default: 0, min: 0 }), // confirmed by Razorpay
    refunds: [refundSchema],
}, { _id: false });

paymentSchema.virtual("refundable").get(function () {
    return this.paymentStatus === "paid" ? this.amount - this.refundRequested : 0;
});

// A refund that we sent, but got no answer to
paymentSchema.virtual("unansweredRefund").get(function () {
    return this.refunds.find(({ status }) => status === "requested");
});

// It must go back, but hasn't been sent yet
paymentSchema.virtual("owesRefund").get(function () {
    return Boolean(this.mustRefund) && (this.refundable > 0 || Boolean(this.unansweredRefund));
});

module.exports = paymentSchema;
