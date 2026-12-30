// The data for the separate React website. It only reads: logging in, booking, reviews and
// hosting stay on our own pages, so there is one set of rules for them.
const mongoose = require("mongoose");
const Booking = require("../models/booking");
const Listing = require("../models/listing");
const User = require("../models/user");
const AppError = require("../utils/AppError");
const findListing = require("../utils/findListing");
const findListings = require("../utils/findListings");
const { CATEGORIES } = require("../utils/listingOptions");
const { getRatingSummary } = require("../utils/listingRating");
const { photoUrl } = require("../utils/photoUrl");
const getPriceRange = require("../utils/priceRange");
const { PUBLIC_USER_FIELDS } = require("../utils/profileRules");
const getReviewPage = require("../utils/reviewPage");
const toText = require("../utils/toText");
const { categoryLabel, toDateText } = require("../utils/viewHelpers");

const PHOTO_WIDTH = 1200;
const MAX_SAVED = 100;

// ---------- What other people may see ----------
// Every field is named here, so that a new one in the database never becomes public by accident.

function toPublicListing(listing) {
  const photos = listing.photoUrls.map((url) => photoUrl(url, PHOTO_WIDTH));
  return {
    id: listing.id,
    title: listing.title,
    description: listing.description,
    image: photos[0],
    images: photos,
    price: listing.price ?? null,
    location: listing.location,
    country: listing.country,
    category: listing.category,
    categoryLabel: categoryLabel(listing.category),
    guests: listing.maxGuests,
    rating: listing.rating?.average ?? null, // null while there are no reviews
    reviews: listing.rating?.count ?? 0,
  };
}

const toPublicPerson = (user) => ({
  name: user.displayName,
  image: user.profileImageUrl,
  bio: user.bio,
  joinedAt: user.createdAt,
});

const toPublicReview = (review, viewer) => ({
  id: review.id,
  rating: review.rating,
  comment: review.comment,
  createdAt: review.createdAt,
  isEdited: review.isEdited,
  isMine: review.isWrittenBy(viewer),
  author: review.author ? toPublicPerson(review.author) : null, // null if the account is gone
});

// ---------- Answers ----------

// GET /api/session: who is logged in. The token is for forms, such as the logout button.
function session(req, res) {
  const { user } = req;
  res.json({
    user: user && { ...toPublicPerson(user), username: user.username, isHost: user.isHost },
    csrfToken: user ? res.locals.csrfToken() : null,
  });
}

// GET /api/listings: the same search as /listings, with the same names in the address
async function listings(req, res) {
  const [result, usedCategories, priceRange] = await Promise.all([
    findListings(req.query),
    Listing.distinct("category"),
    getPriceRange(),
  ]);
  const { listings: found, total, page, totalPages, notices } = result;
  res.json({
    listings: found.map(toPublicListing),
    total,
    page,
    totalPages,
    notices,
    categories: CATEGORIES.filter((category) => usedCategories.includes(category)).map(
      (category) => ({ value: category, label: categoryLabel(category) })
    ),
    priceRange,
  });
}

// GET /api/listings/saved?ids=a,b,c: the wishlist, which each browser keeps for itself
async function savedListings(req, res) {
  const ids = toText(req.query.ids).split(",").filter(mongoose.isValidObjectId).slice(0, MAX_SAVED);
  const found = await Listing.find({ _id: { $in: ids } });
  const inOrder = ids.map((id) => found.find((listing) => listing.id === id)).filter(Boolean);
  res.json({ listings: inOrder.map(toPublicListing) });
}

// GET /api/listings/:id
async function listing(req, res) {
  const found = await findListing(req.params.id);
  const [host, upcoming, ratings] = await Promise.all([
    found.owner ? User.findById(found.owner).select(PUBLIC_USER_FIELDS) : null,
    Booking.findUpcoming(found._id),
    getRatingSummary(found._id),
  ]);
  const isOwner = found.isOwnedBy(req.user);
  res.json({
    listing: {
      ...toPublicListing(found),
      host: host && toPublicPerson(host),
      isOwner,
      canBook: Boolean(host) && !isOwner && found.price != null,
    },
    ratings,
    // Only the days, never who booked them
    bookedDates: upcoming.map(({ checkIn, checkOut }) => ({
      checkIn: toDateText(checkIn),
      checkOut: toDateText(checkOut),
    })),
  });
}

// GET /api/listings/:id/reviews?page=1
async function reviews(req, res) {
  const found = await findListing(req.params.id);
  const { items, total, page, totalPages } = await getReviewPage(found._id, req.query.page);
  res.json({ reviews: items.map((review) => toPublicReview(review, req.user)), total, page, totalPages });
}

function notFound() {
  throw new AppError(404, "There is nothing at this address of the API.");
}

module.exports = { session, listings, savedListings, listing, reviews, notFound };
