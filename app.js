// Builds the Express app. server.js starts it.
const { NODE_ENV } = require("./config/env"); // first, because Express reads NODE_ENV when it loads
const path = require("path");
const express = require("express");
const methodOverride = require("method-override");
const { sessionMiddleware } = require("./config/session");
const apiRoutes = require("./routes/api");
const authRoutes = require("./routes/auth");
const bookingRoutes = require("./routes/bookings");
const hostRoutes = require("./routes/host");
const listingRoutes = require("./routes/listings");
const pageRoutes = require("./routes/pages");
const profileRoutes = require("./routes/profile");
const health = require("./controllers/health");
const webhooks = require("./controllers/webhooks");
const requireDatabase = require("./middleware/requireDatabase");
const { loadUser } = require("./middleware/auth");
const { provideCsrfToken, verifyCsrfToken } = require("./middleware/csrf");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const { securityHeaders, allowFrontend } = require("./middleware/security");
const viewHelpers = require("./utils/viewHelpers");
const { isCloudinaryReady } = require("./config/cloudinary");
const { isGoogleReady } = require("./config/google");
const { isRazorpayReady } = require("./config/razorpay");
const { MAX_IMAGES, MAX_IMAGE_MB, IMAGE_TYPES } = require("./utils/imageRules");
const { DEFAULT_IMAGE_URL } = require("./utils/listingOptions");
const { MIN_COMMENT, MAX_COMMENT } = require("./models/review");
const { MAX_GUESTS } = require("./utils/trip");

const app = express();

app.set("view engine", "ejs"); // EJS is the template engine
app.set("views", path.join(__dirname, "views")); // all EJS files are in the views folder

if (NODE_ENV === "production") {
  app.set("trust proxy", 1); // Render handles HTTPS in front of the app; needed for secure cookies
}

// What pages see if an error happens before we know who is logged in
app.locals.currentUser = null;

// Available in every page
Object.assign(app.locals, viewHelpers, {
  DEFAULT_IMAGE_URL,
  IMAGE_TYPES,
  MAX_COMMENT,
  MAX_GUESTS,
  MAX_IMAGES,
  MAX_IMAGE_MB,
  MIN_COMMENT,
  canUploadPhotos: isCloudinaryReady,
  canPayOnline: isRazorpayReady,
  canUseGoogle: isGoogleReady,
});

app.use(securityHeaders);
app.get("/health", health);
app.use(express.static(path.join(__dirname, "public"))); // CSS, images and other static files

app.use("/api", allowFrontend); // here, so that the website can also read error messages

// Everything below needs the database, because sessions are stored there
app.use(requireDatabase);

// Before the lines that read forms and check for a login. Razorpay has no account here: it proves
// who it is with a signature, which only fits the body exactly as it was sent.
app.post("/webhooks/razorpay", express.raw({ type: "*/*", limit: "1mb" }), webhooks.razorpay);

app.use(sessionMiddleware);
app.use(loadUser);
app.use(provideCsrfToken);

app.use(express.urlencoded({ extended: true })); // form data sent by HTML forms
app.use(express.json()); // JSON request bodies
app.use(methodOverride("_method")); // lets HTML forms send PUT and DELETE with ?_method=PUT
app.use(verifyCsrfToken); // needs the form data, so it comes after the lines above

app.use("/api", apiRoutes);
app.use("/", pageRoutes);
app.use("/", authRoutes);
app.use("/listings", listingRoutes);
app.use("/bookings", bookingRoutes);
app.use("/profile", profileRoutes);
app.use("/host", hostRoutes);

// Must stay last: anything not matched above is a 404, and every error ends up in errorHandler
app.use(notFound);
app.use(errorHandler);

module.exports = app;
