// Stops other websites from submitting forms as a logged-in visitor. Every form includes
// a secret token from the visitor's session, which other sites have no way to read.
const crypto = require("crypto");
const AppError = require("../utils/AppError");
const toText = require("../utils/toText");

const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];
const GUEST_FORMS = ["/login", "/register"];

// Lets pages call csrfToken(). The token is only created when a form needs it.
function provideCsrfToken(req, res, next) {
  res.locals.csrfToken = () => {
    if (!req.session.csrfToken) {
      req.session.csrfToken = crypto.randomBytes(32).toString("hex");
    }
    return req.session.csrfToken;
  };
  next();
}

function hasValidToken(req) {
  const expected = Buffer.from(req.session.csrfToken || "");
  const received = Buffer.from(toText(req.body?._csrf));
  return (
    expected.length > 0 &&
    expected.length === received.length &&
    crypto.timingSafeEqual(expected, received)
  );
}

function verifyCsrfToken(req, res, next) {
  if (SAFE_METHODS.includes(req.method) || hasValidToken(req)) return next();

  // Usually an expired session, so ask them to log in again
  if (!req.user && !GUEST_FORMS.includes(req.path)) {
    return res.redirect(303, "/login?status=login-required");
  }
  throw new AppError(403, "This form has expired. Go back, refresh the page and try again.");
}

module.exports = { provideCsrfToken, verifyCsrfToken };
