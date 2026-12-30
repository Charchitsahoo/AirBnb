// Headers that tell browsers what our pages may do, and which other website may use our API
const cors = require("cors");
const helmet = require("helmet");
const { NODE_ENV, FRONTEND_URL } = require("../config/env");

const securityHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"], // scripts, requests and everything not listed below
      styleSrc: ["'self'", "https://fonts.googleapis.com"],
      fontSrc: ["https://fonts.gstatic.com"],
      imgSrc: ["*", "data:", "blob:"], // listings can use photos from any website
      formAction: ["'self'"],
      frameAncestors: ["'none'"], // no other website can show our pages inside its own
      baseUri: ["'none'"],
      objectSrc: ["'none'"],
    },
  },
  strictTransportSecurity: NODE_ENV === "production", // there is no HTTPS on your own computer
});

// Browsers only let this website read our answers. A list is possible, separated by commas.
const allowedOrigins = (FRONTEND_URL || "")
  .split(",")
  .map((address) => address.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const allowFrontend = cors({ origin: allowedOrigins, credentials: true, methods: ["GET", "HEAD"] });

module.exports = { securityHeaders, allowFrontend };
