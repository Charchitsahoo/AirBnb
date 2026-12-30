// The messages from Razorpay that were dealt with, because it can send the same one again.
// Razorpay stops after a day, so MongoDB deletes these after 30 days by itself.
const mongoose = require("mongoose");

const webhookEventSchema = new mongoose.Schema({
    _id: String, // Razorpay's ID of the message
    type: String, // such as "payment.captured"
    createdAt: { type: Date, default: Date.now, expires: "30d" },
});

module.exports = mongoose.model("WebhookEvent", webhookEventSchema);
