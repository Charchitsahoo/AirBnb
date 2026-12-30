// Express 5 passes errors thrown in async functions to the error handler,
// so these don't need try/catch.
const Booking = require("../models/booking");
const Listing = require("../models/listing");
const Review = require("../models/review");
const User = require("../models/user");
const AppError = require("../utils/AppError");
const toText = require("../utils/toText");
const findErrors = require("../utils/findErrors");
const getValidationMessages = require("../utils/validationMessages");
const findListing = require("../utils/findListing");
const findListings = require("../utils/findListings");
const { getRatingSummary } = require("../utils/listingRating");
const getPriceRange = require("../utils/priceRange");
const getReviewPage = require("../utils/reviewPage");
const STATUS_MESSAGES = require("../utils/statusMessages");
const COUNTRIES = require("../utils/countries");
const { tryToDeleteImages } = require("../utils/imageStorage");
const { CATEGORIES } = require("../utils/listingOptions");
const { MIN_RATINGS, buildSearchUrl, describeFilters } = require("../utils/listingSearch");
const { PUBLIC_USER_FIELDS } = require("../utils/profileRules");
const { parseTrip, toTripQuery } = require("../utils/trip");
const wantsJson = require("../utils/wantsJson");

const FORM_CHOICES = { categories: CATEGORIES, countries: COUNTRIES };

// Picks out only the fields a visitor may set. The owner and the rating are never among them.
function getListingData(body = {}) {
  return {
    title: toText(body.title),
    description: toText(body.description),
    image: { url: toText(body.image?.url) },
    price: toText(body.price),
    location: toText(body.location),
    country: toText(body.country),
    category: toText(body.category),
    maxGuests: toText(body.maxGuests),
  };
}

// GET /listings
async function index(req, res) {
  const [result, countries, usedCategories, priceRange] = await Promise.all([
    findListings(req.query),
    Listing.distinct("country"),
    Listing.distinct("category"),
    getPriceRange(),
  ]);
  const { listings: allListings, total, page, totalPages, values, dates, notices } = result;

  // Only categories that have listings (and the chosen one), each with a link that keeps
  // the rest of the search
  const categoryLinks = CATEGORIES.filter(
    (category) => usedCategories.includes(category) || category === values.category
  ).map((category) => ({ category, url: buildSearchUrl(values, { category }) }));
  const activeFilters = describeFilters(values, dates);

  res.render("listings/index", {
    allListings,
    total,
    page,
    totalPages,
    previousUrl: page > 1 ? buildSearchUrl(values, { page: page - 1 }) : null,
    nextUrl: page < totalPages ? buildSearchUrl(values, { page: page + 1 }) : null,
    search: values,
    isSearching: activeFilters.length > 0,
    isDateSearch: Boolean(dates),
    activeFilters,
    minRatings: MIN_RATINGS,
    priceRange,
    tripQuery: toTripQuery(values),
    notices,
    countries: countries.filter(Boolean),
    categoryLinks,
    allCategoriesUrl: buildSearchUrl(values, { category: "" }),
    statusMessage: STATUS_MESSAGES.get(req.query.status),
  });
}

// GET /listings/new
function newForm(req, res) {
  res.render("listings/new", { ...FORM_CHOICES, listing: {}, errors: [] });
}

// POST /listings
async function create(req, res) {
  const data = getListingData(req.body);
  const listing = new Listing({ ...data, owner: req.user._id });

  const error = await findErrors(listing);
  if (error) {
    if (wantsJson(req)) throw error; // sent by the script that uploads photos
    // Show the form again with what was typed
    return res.status(400).render("listings/new", {
      ...FORM_CHOICES,
      listing: data,
      errors: getValidationMessages(error),
    });
  }

  await listing.save();
  if (wantsJson(req)) return res.status(201).json({ id: listing.id });
  res.redirect(303, `/listings/${listing.id}?status=created`);
}

// The finished stays of this person that they haven't reviewed yet, latest first
async function findStaysToReview(listing, user) {
  if (!user || listing.isOwnedBy(user)) return [];
  const reviewed = await Review.distinct("booking", { listing: listing._id, author: user._id });
  return Booking.findFinishedStays(listing._id, user._id).where({ _id: { $nin: reviewed } }).limit(20);
}

// The page of one listing. Also used to show a review again that had a mistake:
//   review       - what was typed
//   reviewErrors - what is wrong with it
async function showListing(req, res, { listing, status = 200, review, reviewErrors = [] }) {
  const [host, upcoming, ratings, reviewPage, staysToReview] = await Promise.all([
    // Sample listings have no owner, and an owner's account may be gone
    listing.owner ? User.findById(listing.owner).select(PUBLIC_USER_FIELDS) : null,
    Booking.findUpcoming(listing._id),
    getRatingSummary(listing._id),
    getReviewPage(listing._id, req.query.reviewPage),
    findStaysToReview(listing, req.user),
  ]);

  const stay = parseTrip(req.query);
  const { items: reviews, page, totalPages } = reviewPage;
  const reviewPageUrl = (number) => {
    const params = new URLSearchParams(toTripQuery(stay)); // keeps the chosen dates
    params.set("reviewPage", number);
    return `/listings/${listing.id}?${params}#reviews`;
  };

  // A message about a review belongs next to the reviews, not at the top of the page
  const { status: messageKey } = req.query;
  const message = STATUS_MESSAGES.get(messageKey);
  const isAboutReview = Boolean(message) && messageKey.startsWith("review-");

  res.status(status).render("listings/show", {
    listing,
    host,
    upcoming,
    stay,
    isOwner: listing.isOwnedBy(req.user),
    ratings,
    reviews,
    page,
    totalPages,
    previousUrl: page > 1 ? reviewPageUrl(page - 1) : null,
    nextUrl: page < totalPages ? reviewPageUrl(page + 1) : null,
    staysToReview,
    review: review || { booking: toText(req.query.booking) }, // chosen on the page of a booking
    reviewErrors,
    reviewMessage: isAboutReview ? message : null,
    statusMessage: isAboutReview ? null : message,
  });
}

// GET /listings/:id
async function show(req, res) {
  await showListing(req, res, { listing: await findListing(req.params.id) });
}

// GET /listings/:id/edit
function editForm(req, res) {
  const { listing } = req; // loaded by isOwner
  res.render("listings/edit", {
    ...FORM_CHOICES,
    id: listing.id,
    listing,
    images: listing.images,
    errors: [],
    statusMessage: STATUS_MESSAGES.get(req.query.status),
    flashType: req.query.status === "photos-failed" ? "notice" : "success",
  });
}

// PUT /listings/:id
async function update(req, res) {
  const { listing } = req; // loaded by isOwner
  const data = getListingData(req.body);
  listing.set({
    ...data,
    image: { filename: listing.image.filename, url: data.image.url },
  });

  const error = await findErrors(listing);
  if (error) {
    return res.status(400).render("listings/edit", {
      ...FORM_CHOICES,
      id: listing.id,
      listing: data,
      images: listing.images,
      errors: getValidationMessages(error),
    });
  }

  await listing.save();
  res.redirect(303, `/listings/${listing.id}?status=updated`);
}

// DELETE /listings/:id
async function destroy(req, res) {
  const { listing } = req; // loaded by isOwner
  if ((await Booking.findUpcoming(listing._id)).length > 0) {
    throw new AppError(409, "This listing has bookings that aren't finished yet, so it can't be deleted now.");
  }
  await listing.deleteOne();
  await Review.deleteMany({ listing: listing._id });
  await tryToDeleteImages(listing.images);
  res.redirect(303, req.user.isHost ? "/host/listings?status=deleted" : "/listings?status=deleted");
}

module.exports = { index, newForm, create, show, showListing, editForm, update, destroy };
