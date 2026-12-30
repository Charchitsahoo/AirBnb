const mongoose = require("mongoose");
const { MAX_NIGHTS, getTotalPrice } = require("../utils/bookingRules");
const { toDateText, today, addDays, countNights } = require("../utils/dates");
const { getHoldEnd, getReleaseTime, toPaise } = require("../utils/paymentRules");
const { MAX_GUESTS } = require("../utils/trip");
const paymentSchema = require("./paymentSchema");
const Schema = mongoose.Schema;

// "expired" is for bookings that weren't paid in time
const STATUSES = ["pending", "confirmed", "cancelled", "rejected", "completed", "expired"];
const ACTIVE_STATUSES = ["pending", "confirmed"]; // these hold their dates

// "immutable" means that it can't be changed after the booking is made
const reference = (model) => ({
    type: Schema.Types.ObjectId,
    ref: model,
    required: true,
    immutable: true,
});

const bookingSchema = new Schema({
    listing: reference("Listing"),
    guest: reference("User"),
    host: reference("User"), // the listing's owner

    checkIn: { type: Date, required: true, immutable: true },
    checkOut: {
        type: Date,
        required: true,
        immutable: true,
        validate: {
            validator: function (checkOut) { return checkOut > this.checkIn; },
            message: "Check-out must be after check-in",
        },
    },
    numberOfGuests: {
        type: Number,
        required: true,
        immutable: true,
        min: [1, "There must be at least 1 guest"],
        max: [MAX_GUESTS, `There can be up to ${MAX_GUESTS} guests`],
        validate: [Number.isInteger, "The number of guests must be a whole number"],
    },

    // The listing's price at the moment of booking. Later price changes don't touch it.
    pricePerNight: { type: Number, required: true, immutable: true, min: 0 },

    // These three are filled in below, from the dates and the price
    totalNights: { type: Number, required: true, immutable: true, min: 1, max: MAX_NIGHTS },
    totalPrice: { type: Number, required: true, immutable: true, min: 0 },
    nights: { type: [Date], immutable: true }, // every night of the stay, for the index below

    status: { type: String, enum: STATUSES, default: "pending" },

    // Only for bookings that are paid online. The status of the payment is separate from the
    // status of the booking: a cancelled booking stays paid until its money is refunded.
    payment: paymentSchema,
    holdExpiresAt: Date, // until then the guest can pay. Removed once the booking is paid.
}, { timestamps: true });

// Makes double bookings impossible. MongoDB itself refuses to save a second pending or
// confirmed booking for the same listing and night, even if two requests arrive at exactly
// the same moment. Bookings with another status are left out, so their nights are free again.
bookingSchema.index(
    { listing: 1, nights: 1 },
    { unique: true, partialFilterExpression: { status: { $in: ACTIVE_STATUSES } } }
);

// For the lists of a guest and a host, and for finding stays that are over
bookingSchema.index({ guest: 1, createdAt: -1, _id: -1 });
bookingSchema.index({ host: 1, createdAt: -1, _id: -1 });
bookingSchema.index({ status: 1, checkOut: 1 });

// One order and one payment can never belong to two bookings. Bookings without them are left out.
for (const field of ["payment.razorpayOrderId", "payment.razorpayPaymentId"]) {
    bookingSchema.index(
        { [field]: 1 },
        { unique: true, partialFilterExpression: { [field]: { $type: "string" } } }
    );
}

bookingSchema.pre("validate", function () {
    if (!this.isNew || !this.checkIn || !this.checkOut) return;
    const firstNight = toDateText(this.checkIn);
    this.totalNights = countNights(this.checkIn, this.checkOut);
    this.totalPrice = getTotalPrice(this.pricePerNight, this.totalNights);
    this.nights = Array.from({ length: this.totalNights }, (_, number) => addDays(firstNight, number));
});

// Short enough to read out on the phone. Guests and hosts see the same one.
bookingSchema.virtual("reference").get(function () {
    return this.id.slice(-8).toUpperCase();
});

// ---------- Paying ----------

// Turns a new booking into one that must be paid. It holds its dates like any other pending
// booking, but only for a while. Call it after validate(), which works out the total.
bookingSchema.methods.waitForPayment = function () {
    this.payment = { amount: toPaise(this.totalPrice) };
    this.holdExpiresAt = getHoldEnd();
};
bookingSchema.methods.isUnpaid = function () {
    return this.status === "pending" && Boolean(this.payment);
};
bookingSchema.methods.canBePaid = function () {
    return this.isUnpaid() && this.holdExpiresAt > new Date();
};

// Frees the dates of bookings that weren't paid in time. Nothing runs in the background, so this
// is called before new bookings are made and before bookings are shown.
bookingSchema.statics.releaseExpiredHolds = function (filter = {}) {
    return this.updateMany(
        { ...filter, status: "pending", holdExpiresAt: { $lte: getReleaseTime() } },
        { status: "expired" }
    );
};

// Hosts only see a booking once it is paid, or if it is a request without payment.
// The first one is for lists, the second one for a single booking.
bookingSchema.statics.forHost = (host) => ({
    host,
    "payment.mustRefund": { $ne: true },
    $or: [{ payment: { $exists: false } }, { "payment.paidAt": { $exists: true } }],
});
bookingSchema.methods.isForHost = function (host) {
    if (!this.host.equals(host)) return false;
    return !this.payment || Boolean(this.payment.paidAt && !this.payment.mustRefund);
};

// ---------- What can be done with a booking ----------

// A guest can always take back a request. A confirmed stay can be cancelled until the day before.
bookingSchema.methods.canBeCancelled = function () {
    if (this.status === "pending") return true;
    return this.status === "confirmed" && toDateText(this.checkIn) > today();
};

// Hosts only answer requests without payment. A booking that must be paid is confirmed by its payment.
bookingSchema.methods.canBeAnswered = function () {
    return this.status === "pending" && !this.payment;
};

// It makes no sense to confirm a stay that should have started already
bookingSchema.methods.canBeConfirmed = function () {
    return this.canBeAnswered() && toDateText(this.checkIn) >= today();
};

// There is no refund policy yet, so nothing is refunded by itself. The host decides after the
// guest has cancelled.
bookingSchema.methods.canBeRefunded = function () {
    return this.status === "cancelled" && this.payment?.refundable > 0;
};

// Only a guest who really stayed can write a review. A confirmed stay that is over counts too,
// because it is only marked as completed when someone looks at their bookings.
const isOver = () => [
    { status: "completed" },
    { status: "confirmed", checkOut: { $lte: today() } },
];
bookingSchema.methods.canBeReviewed = function () {
    if (this.status === "completed") return true;
    return this.status === "confirmed" && toDateText(this.checkOut) <= today();
};
bookingSchema.statics.findFinishedStays = function (listing, guest) {
    return this.find({ listing, guest, $or: isOver() }).sort({ checkOut: -1 });
};

// Matches the bookings that hold their dates right now. "null" is for those without a time limit.
const isActive = () => ({
    status: { $in: ACTIVE_STATUSES },
    $or: [{ holdExpiresAt: null }, { holdExpiresAt: { $gt: getReleaseTime() } }],
});

// Matches the bookings that share a night with these dates. Checking in on the day
// that someone else checks out is fine.
const overlaps = (checkIn, checkOut) => ({
    ...isActive(),
    checkIn: { $lt: checkOut },
    checkOut: { $gt: checkIn },
});
bookingSchema.statics.findOverlap = function (listing, checkIn, checkOut) {
    return this.findOne({ listing, ...overlaps(checkIn, checkOut) });
};

// The IDs of all listings that aren't free on these dates, for the search page
bookingSchema.statics.findBookedListings = function (checkIn, checkOut) {
    return this.distinct("listing", overlaps(checkIn, checkOut));
};

// The bookings that hold a listing's dates now or later, soonest first
bookingSchema.statics.findUpcoming = function (listing) {
    return this.find({
        listing,
        ...isActive(),
        checkOut: { $gt: today() },
    }).sort({ checkIn: 1 });
};

// Nothing runs in the background, so this is called before bookings are shown
bookingSchema.statics.updateOldBookings = function () {
    return Promise.all([
        this.releaseExpiredHolds(),
        this.updateMany(
            { status: "confirmed", checkOut: { $lte: today() } },
            { status: "completed" }
        ),
    ]);
};

const Booking = mongoose.model("Booking", bookingSchema);
module.exports = Object.assign(Booking, { STATUSES });
