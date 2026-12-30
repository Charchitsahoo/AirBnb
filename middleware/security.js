// Headers that tell browsers what our pages may do, and which other website may use our API
const cors = require("cors");
const helmet = require("helmet");
const { NODE_ENV, FRONTEND_URL } = require("../config/env");

const directives = {
  defaultSrc: ["'self'"], // scripts, requests and everything not listed below
  styleSrc: ["'self'", "https://fonts.googleapis.com"],
  fontSrc: ["https://fonts.gstatic.com"],
  imgSrc: ["*", "data:", "blob:"], // listings can use photos from any website
  formAction: ["'self'"],
  frameAncestors: ["'none'"], // no other website can show our pages inside its own
  baseUri: ["'none'"],
  objectSrc: ["'none'"],
};

const securityHeaders = helmet({
  contentSecurityPolicy: { useDefaults: false, directives },
  strictTransportSecurity: NODE_ENV === "production", // there is no HTTPS on your own computer
});

// Razorpay's payment window needs more than our own pages: its script, its frame with the card
// form, and inline styles. Only the payment page allows them.
const API = "https://api.razorpay.com";
const CHECKOUT = "https://checkout.razorpay.com";
const checkoutPolicy = helmet.contentSecurityPolicy({
  useDefaults: false,
  directives: {
    ...directives,
    scriptSrc: ["'self'", CHECKOUT],
    styleSrc: [...directives.styleSrc, "'unsafe-inline'"],
    frameSrc: [API, CHECKOUT],
    connectSrc: ["'self'", API, CHECKOUT, "https://lumberjack.razorpay.com"],
    formAction: ["'self'", API],
  },
});

function allowCheckout(req, res, next) {
  res.removeHeader("Cross-Origin-Opener-Policy"); // banks open their own window, which has to report back
  res.set("Referrer-Policy", "strict-origin-when-cross-origin"); // Razorpay checks which website asks
  checkoutPolicy(req, res, next);
}

// Browsers only let this website read our answers. A list is possible, separated by commas.
const allowedOrigins = (FRONTEND_URL || "")
  .split(",")
  .map((address) => address.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const allowFrontend = cors({ origin: allowedOrigins, credentials: true, methods: ["GET", "HEAD"] });

module.exports = { securityHeaders, allowCheckout, allowFrontend };
