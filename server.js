// Entry point: connects to the database, then starts the web server.
const { PORT, NODE_ENV, SESSION_SECRET } = require("./config/env");

// Anyone who guesses the secret could log in as any user, so don't start without a good one
if (!SESSION_SECRET || SESSION_SECRET.length < 32) {
  console.error("SESSION_SECRET must be set to at least 32 random characters. See .env.example.");
  process.exit(1);
}

const app = require("./app");
const { isCloudinaryReady } = require("./config/cloudinary");
const { connectDB, disconnectDB } = require("./config/db");
const { isGoogleReady } = require("./config/google");
const { isRazorpayReady, isTestMode } = require("./config/razorpay");
const Booking = require("./models/booking");
const Review = require("./models/review");
const User = require("./models/user");

async function startServer() {
  try {
    await connectDB();
    // Wait for the indexes that keep emails unique and prevent double bookings and double reviews
    await Promise.all([User.init(), Booking.init(), Review.init()]);
  } catch (err) {
    console.error("Could not set up MongoDB:", err.message);
    process.exit(1);
  }

  const server = app.listen(PORT, (err) => {
    if (err) {
      console.error("Could not start the server:", err.message);
      process.exit(1);
    }
    console.log(`Server is listening on http://localhost:${PORT} (${NODE_ENV})`);
    if (!isCloudinaryReady) {
      console.log("Photo uploads are off until the CLOUDINARY settings are filled in. See .env.example.");
    }
    if (!isGoogleReady) {
      console.log("Google sign-in is off until the GOOGLE settings are filled in. See .env.example.");
    }
    if (!isRazorpayReady) {
      console.log("Online payments are off until the RAZORPAY settings are filled in. See .env.example.");
    } else if (isTestMode) {
      console.log("Razorpay is in test mode: no real money is moved.");
    }
  });

  // Render keeps connections open to use them again. If we close them first, visitors
  // sometimes see a 502 error, so wait longer than Node's 5 seconds.
  server.keepAliveTimeout = 120 * 1000;
  server.headersTimeout = 121 * 1000;

  // Ctrl+C or a stop request from the host: finish open requests, then close the database
  const shutDown = () => {
    console.log("Shutting down...");
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.once("SIGINT", shutDown);
  process.once("SIGTERM", shutDown);
}

startServer();
