const mongoose = require("mongoose");
const { MAX_IMAGES } = require("../utils/imageRules");
const { CATEGORIES, DEFAULT_CATEGORY, DEFAULT_IMAGE_URL } = require("../utils/listingOptions");
const { MAX_GUESTS } = require("../utils/trip");
const Schema = mongoose.Schema;

// An uploaded photo. Mongoose gives each one an _id, which is used to replace or delete it.
const imageSchema = new Schema({
    url: { type: String, required: true },
    filename: { type: String, required: true }, // Cloudinary's public ID
});

const listingSchema = new Schema({
    title: {
        type: String,
        required: [true, "Title is required"],
        trim: true,
        maxlength: [100, "Title must be 100 characters or fewer"],
    },
    description: {
        type: String,
        required: [true, "Description is required"],
        trim: true,
        maxlength: [2000, "Description must be 2000 characters or fewer"],
    },

    // Uploaded photos. The first one is the cover.
    images: {
        type: [imageSchema],
        validate: [(images) => images.length <= MAX_IMAGES, `A listing can have up to ${MAX_IMAGES} photos`],
    },

    // A photo from another website. Shown while there are no uploaded photos, which also
    // covers every listing from before uploads existed.
    image: {
        filename: {
            type: String,
            default: "listingimage"
        },
        url: {
            type: String,
            default: DEFAULT_IMAGE_URL,
            set: (url) => url || DEFAULT_IMAGE_URL, // left blank in the form
            match: [/^https?:\/\/\S+$/i, "Image must be a web address starting with http:// or https://"],
        }
    },

    price: {
        type: Number,
        cast: "Price must be a number",
        required: [true, "Price is required"],
        min: [0, "Price cannot be negative"],
        max: [10000000, "Price cannot be more than 10,000,000"],
    },
    location: {
        type: String,
        required: [true, "Location is required"],
        trim: true,
        maxlength: [100, "Location must be 100 characters or fewer"],
    },
    country: {
        type: String,
        required: [true, "Country is required"],
        trim: true,
        maxlength: [100, "Country must be 100 characters or fewer"],
    },
    category: {
        type: String,
        default: DEFAULT_CATEGORY,
        set: (category) => category || DEFAULT_CATEGORY,
        enum: { values: CATEGORIES, message: "Choose a category from the list" },
    },
    // Listings from before this field existed have the website's limit, as they always did
    maxGuests: {
        type: Number,
        default: MAX_GUESTS,
        cast: "The number of guests must be a number",
        required: [true, "Choose how many guests can stay"],
        min: [1, "There must be room for at least 1 guest"],
        max: [MAX_GUESTS, `There can be room for up to ${MAX_GUESTS} guests`],
        validate: [Number.isInteger, "The number of guests must be a whole number"],
    },

    // The average of the reviews, saved here so that search can filter and sort by it.
    // Only utils/listingRating.js changes it, and it isn't there while there are no reviews.
    rating: {
        average: Number,
        count: Number,
    },
    ratingVersion: Number, // counts the changes, so that two at the same time can't mix

    // Not required: listings from before accounts existed have no owner, so nobody can change them
    owner: {
        type: Schema.Types.ObjectId,
        ref: "User",
    },
}, { timestamps: true }); // adds createdAt and updatedAt

// The fields used for filtering and sorting
listingSchema.index({ createdAt: -1, _id: -1 });
listingSchema.index({ "rating.average": -1, "rating.count": -1, createdAt: -1, _id: -1 });
listingSchema.index({ price: 1 });
listingSchema.index({ country: 1 });
listingSchema.index({ category: 1 });
listingSchema.index({ owner: 1, createdAt: -1, _id: -1 }); // a host's own listings, newest first

// The photos to show, whichever kind the listing has. There is always at least one.
listingSchema.virtual("photoUrls").get(function () {
    if (this.images.length > 0) return this.images.map(({ url }) => url);
    return [this.image.url || DEFAULT_IMAGE_URL];
});
listingSchema.virtual("coverUrl").get(function () {
    return this.photoUrls[0];
});

listingSchema.methods.isOwnedBy = function (user) {
    return Boolean(user && this.owner && this.owner.equals(user._id));
};

module.exports = mongoose.model("Listing", listingSchema);
