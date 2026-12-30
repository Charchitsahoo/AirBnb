const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const MIN_COMMENT = 10;
const MAX_COMMENT = 1000;

// "immutable" means that it can't be changed after the review is written
const reference = (model) => ({
    type: Schema.Types.ObjectId,
    ref: model,
    required: true,
    immutable: true,
});

const reviewSchema = new Schema({
    listing: reference("Listing"),
    author: reference("User"),
    booking: reference("Booking"), // the finished stay that this review is about

    rating: {
        type: Number,
        cast: "Choose between 1 and 5 stars",
        required: [true, "Choose between 1 and 5 stars"],
        min: [1, "Choose between 1 and 5 stars"],
        max: [5, "Choose between 1 and 5 stars"],
        validate: [Number.isInteger, "Choose a whole number of stars"],
    },
    comment: {
        type: String,
        trim: true,
        required: [true, "Write a few words about your stay"],
        minlength: [MIN_COMMENT, `Your review must be at least ${MIN_COMMENT} characters`],
        maxlength: [MAX_COMMENT, `Your review must be ${MAX_COMMENT} characters or fewer`],
    },
}, { timestamps: true });

// One review for each booking. MongoDB itself refuses a second one, even if two are sent
// at exactly the same moment.
reviewSchema.index({ booking: 1 }, { unique: true });

// For a listing's reviews, newest first, and for counting its stars
reviewSchema.index({ listing: 1, createdAt: -1, _id: -1 });
reviewSchema.index({ listing: 1, rating: 1 });

reviewSchema.virtual("isEdited").get(function () {
    return this.updatedAt > this.createdAt;
});

// The author is missing if their account is gone
reviewSchema.methods.isWrittenBy = function (user) {
    return Boolean(user && this.author?.equals(user._id));
};

const Review = mongoose.model("Review", reviewSchema);
module.exports = Object.assign(Review, { MIN_COMMENT, MAX_COMMENT });
