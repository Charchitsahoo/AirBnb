const User = require("../models/user");
const AppError = require("../utils/AppError");
const findListing = require("../utils/findListing");
const wantsJson = require("../utils/wantsJson");

// Runs on every request: finds out who is logged in, for the routes and the pages
async function loadUser(req, res, next) {
  const { userId } = req.session;
  req.user = userId ? await User.findById(userId) : null;
  res.locals.currentUser = req.user;
  if (req.user) {
    res.set("Cache-Control", "no-store"); // don't show private pages again after logout
  }
  next();
}

function isLoggedIn(req, res, next) {
  if (req.user) return next();
  if (wantsJson(req)) throw new AppError(401, "Please log in to continue.");
  if (req.method === "GET") {
    req.session.returnTo = req.baseUrl + req.path; // come back here after logging in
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

module.exports = { loadUser, isLoggedIn, isLoggedOut, isHost, isGuest, isOwner };
