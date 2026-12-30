const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const DEFAULT_IMAGE_URL =
  "https://images.unsplash.com/photo-1561045439-ce8ec5bc42f8?auto=format&fit=crop&w=800&q=60";

const listingSchema = new Schema({
    title: {
        type: String,
        required: [true, "Title is required"],
        trim: true,
    },
    description: String,

    image: {
        filename: {
            type: String,
            default: "listingimage"
        },
        url: {
            type: String,
            default: DEFAULT_IMAGE_URL
        }
    },

    price: {
        type: Number,
        cast: "Price must be a number",
        min: [0, "Price cannot be negative"],
    },
    location: String,
    country: String,
});

module.exports = mongoose.model("Listing", listingSchema);
