const mongoose = require("mongoose");
const { CATEGORIES, DEFAULT_CATEGORY, DEFAULT_IMAGE_URL } = require("../utils/listingOptions");
const Schema = mongoose.Schema;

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
    // Not required: listings from before accounts existed have no owner, so nobody can change them
    owner: {
        type: Schema.Types.ObjectId,
        ref: "User",
    },
}, { timestamps: true }); // adds createdAt and updatedAt

// The fields used for filtering and sorting
listingSchema.index({ price: 1 });
listingSchema.index({ country: 1 });
listingSchema.index({ category: 1 });
listingSchema.index({ owner: 1, createdAt: -1, _id: -1 }); // a host's own listings, newest first

listingSchema.methods.isOwnedBy = function (user) {
    return Boolean(user && this.owner && this.owner.equals(user._id));
};

module.exports = mongoose.model("Listing", listingSchema);
