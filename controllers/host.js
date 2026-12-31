const Booking = require("../models/booking");
const Listing = require("../models/listing");
const getListingPage = require("../utils/listingPage");
const STATUS_MESSAGES = require("../utils/statusMessages");
const { parseSearch, NEWEST_FIRST } = require("../utils/listingSearch");
const { PUBLIC_USER_FIELDS } = require("../utils/profileRules");

const RECENT_COUNT = 4;
const REQUEST_COUNT = 3;

// GET /host/register. Hosts are chosen with init/set-host.js, so this page only explains that.
function about(req, res) {
  if (req.user?.isHost) return res.redirect(303, "/host/dashboard?status=already-host");
  res.render("host/host-about");
}

// GET /host/dashboard
async function dashboard(req, res) {
  await Booking.updateOldBookings();
  const ownListings = { owner: req.user._id };
  const requests = { ...Booking.forHost(req.user._id), status: "pending" };
  const [totalListings, recentListings, totalRequests, newestRequests, upcomingStays] =
    await Promise.all([
      Listing.countDocuments(ownListings),
      Listing.find(ownListings).sort(NEWEST_FIRST).limit(RECENT_COUNT),
      Booking.countDocuments(requests),
      Booking.find(requests)
        .sort(NEWEST_FIRST)
        .limit(REQUEST_COUNT)
        .populate([{ path: "listing" }, { path: "guest", select: PUBLIC_USER_FIELDS }]),
      Booking.countDocuments({ host: req.user._id, status: "confirmed" }),
    ]);

  res.render("host/host-dashboard", {
    host: req.user,
    totalListings,
    activeListings: totalListings, // listings can't be paused yet, so all of them are active
    recentListings,
    totalRequests,
    newestRequests,
    upcomingStays,
    statusMessage: STATUS_MESSAGES.get(req.query.status),
  });
}

// GET /host/listings
async function listings(req, res) {
  const { page: requestedPage } = parseSearch(req.query);
  const result = await getListingPage({ owner: req.user._id }, NEWEST_FIRST, requestedPage);
  const { page, totalPages } = result;

  res.render("host/host-listings", {
    ...result,
    previousUrl: page > 1 ? `/host/listings?page=${page - 1}` : null,
    nextUrl: page < totalPages ? `/host/listings?page=${page + 1}` : null,
    statusMessage: STATUS_MESSAGES.get(req.query.status),
  });
}

module.exports = { about, dashboard, listings };
