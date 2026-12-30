// Slows down anyone who guesses passwords, fills the site with accounts and photos, or blocks dates.
// The counts are kept in memory, which is enough while the site runs on one server.
const { rateLimit, ipKeyGenerator } = require("express-rate-limit");
const { isRazorpayReady } = require("../config/razorpay");
const AppError = require("../utils/AppError");
const toText = require("../utils/toText");

const MINUTE = 60 * 1000; // in milliseconds

function limitTo(limit, { minutes, ...options }) {
  return rateLimit({
    windowMs: minutes * MINUTE,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res, next) => {
      next(new AppError(429, `Too many attempts. Please wait ${minutes} minutes and try again.`));
    },
    ...options,
  });
}

const getEmail = (req) => toText(req.body?.email).toLowerCase().slice(0, 254);
const getAddress = (req) => ipKeyGenerator(req.ip);

// Only wrong passwords count. The first limit is for one visitor and one account. The second is
// for everyone who tries the same account, in case someone uses many computers.
const limitLogins = [
  limitTo(10, {
    minutes: 15,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `${getAddress(req)} ${getEmail(req)}`,
  }),
  limitTo(50, { minutes: 15, skipSuccessfulRequests: true, keyGenerator: getEmail }),
];

const limitRegistrations = limitTo(50, { minutes: 60, keyGenerator: getAddress });

// Use the ones below after isLoggedIn
const getUser = (req) => req.user.id;
const limitUploads = limitTo(60, { minutes: 60, keyGenerator: getUser });
const limitPayments = limitTo(60, { minutes: 15, keyGenerator: getUser });

// Unpaid bookings hold their dates for a while, so nobody can start one after the other
const limitBookings = limitTo(20, {
  minutes: 60,
  keyGenerator: getUser,
  skipFailedRequests: true,
  skip: () => !isRazorpayReady,
});

module.exports = { limitLogins, limitRegistrations, limitUploads, limitPayments, limitBookings };
