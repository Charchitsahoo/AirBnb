const Review = require("../models/review");
const User = require("../models/user");
const AppError = require("../utils/AppError");
const findListing = require("../utils/findListing");
const wantsJson = require("../utils/wantsJson");

// Runs on every request: finds out who is logged in, for the routes and the pages
async function loadUser(req, res, next) {
  const { userId } = req.session;
  req.user = userId ? await User.findById(userId) : null;
  res.locals.currentUser = req.user;
  // Pages differ from person to person, so nothing between us and the browser may keep a copy.
  // After logout, the browser shouldn't show private pages again either.
  res.set("Cache-Control", req.user ? "no-store" : "private, no-cache");
  next();
}

function isLoggedIn(req, res, next) {
  if (req.user) return next();
  if (wantsJson(req)) throw new AppError(401, "Please log in to continue.");
  if (req.method === "GET") {
    req.session.returnTo = req.originalUrl; // come back here after logging in
  }
  res.redirect(303, "/login?status=login-required");
}

function isLoggedOut(req, res, next) {
  if (!req.user) return next();
  res.redirect(303, "/listings");
}

// Use the ones below after isLoggedIn. The role always comes from the database,
// never from anything the browser sends.
function isHost(req, res, next) {
  if (!req.user.isHost) {
    throw new AppError(403, "This page is for hosts. Choose \"Become a Host\" in the menu to get started.");
  }
  next();
}

function isGuest(req, res, next) {
  if (!req.user.isHost) return next();
  res.redirect(303, "/host/dashboard?status=already-host");
}

// For routes with an :id. Puts the listing in req.listing.
async function isOwner(req, res, next) {
  const listing = await findListing(req.params.id);
  if (!listing.isOwnedBy(req.user)) {
    throw new AppError(403, "Only the owner of this listing can change it");
  }
  req.listing = listing;
  next();
}

// For routes with an :id and a :reviewId. Puts the review in req.review.
async function isReviewAuthor(req, res, next) {
  const { id, reviewId } = req.params;
  const review = await Review.findOne({ _id: reviewId, listing: id });
  if (!review) throw new AppError(404, "Review not found");
  if (!review.isWrittenBy(req.user)) {
    throw new AppError(403, "Only the person who wrote this review can change it");
  }
  req.review = review;
  next();
}

module.exports = { loadUser, isLoggedIn, isLoggedOut, isHost, isGuest, isOwner, isReviewAuthor };
