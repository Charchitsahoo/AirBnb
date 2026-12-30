const mongoose = require("mongoose");
const { MAX_NIGHTS, getTotalPrice } = require("../utils/bookingRules");
const { toDateText, today, addDays, countNights } = require("../utils/dates");
const { MAX_GUESTS } = require("../utils/trip");
const Schema = mongoose.Schema;

const STATUSES = ["pending", "confirmed", "cancelled", "rejected", "completed"];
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

bookingSchema.pre("validate", function () {
    if (!this.isNew || !this.checkIn || !this.checkOut) return;
    const firstNight = toDateText(this.checkIn);
    this.totalNights = countNights(this.checkIn, this.checkOut);
    this.totalPrice = getTotalPrice(this.pricePerNight, this.totalNights);
    this.nights = Array.from({ length: this.totalNights }, (_, number) => addDays(firstNight, number));
});

// A guest can always take back a request. A confirmed stay can be cancelled until the day before.
bookingSchema.methods.canBeCancelled = function () {
    if (this.status === "pending") return true;
    return this.status === "confirmed" && toDateText(this.checkIn) > today();
};

// It makes no sense to confirm a stay that should have started already
bookingSchema.methods.canBeConfirmed = function () {
    return this.status === "pending" && toDateText(this.checkIn) >= today();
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

// Matches the bookings that share a night with these dates. Checking in on the day
// that someone else checks out is fine.
const overlaps = (checkIn, checkOut) => ({
    status: { $in: ACTIVE_STATUSES },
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
        status: { $in: ACTIVE_STATUSES },
        checkOut: { $gt: today() },
    }).sort({ checkIn: 1 });
};

// Nothing runs in the background, so this is called before bookings are shown
bookingSchema.statics.completePastStays = function () {
    return this.updateMany(
        { status: "confirmed", checkOut: { $lte: today() } },
        { status: "completed" }
    );
};

const Booking = mongoose.model("Booking", bookingSchema);
module.exports = Object.assign(Booking, { STATUSES });
