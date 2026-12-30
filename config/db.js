const mongoose = require("mongoose");
const { MONGO_URI } = require("./env");

// Log every change in the connection. Mongoose reconnects by itself.
mongoose.connection.on("connected", () => console.log("MongoDB connected"));
mongoose.connection.on("disconnected", () => console.log("MongoDB disconnected"));
mongoose.connection.on("error", (err) => console.error("MongoDB error:", err.message));

async function connectDB() {
  if (!MONGO_URI) {
    throw new Error("MONGO_URI is not set. Copy .env.example to .env and fill it in.");
  }
  // Give up after 10 seconds instead of the default 30
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 });
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = { connectDB, disconnectDB };
