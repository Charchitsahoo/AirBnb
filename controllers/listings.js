// Express 5 passes errors thrown in async functions to the error handler,
// so these don't need try/catch.
const Booking = require("../models/booking");
const Listing = require("../models/listing");
const User = require("../models/user");
const AppError = require("../utils/AppError");
const toText = require("../utils/toText");
const getValidationMessages = require("../utils/validationMessages");
const findListing = require("../utils/findListing");
const getListingPage = require("../utils/listingPage");
const STATUS_MESSAGES = require("../utils/statusMessages");
const COUNTRIES = require("../utils/countries");
const { tryToDeleteImages } = require("../utils/imageStorage");
const { CATEGORIES } = require("../utils/listingOptions");
const { parseSearch, buildSearchUrl, describeFilters } = require("../utils/listingSearch");
const { PUBLIC_USER_FIELDS } = require("../utils/profileRules");
const { parseTrip, toTripQuery } = require("../utils/trip");
const wantsJson = require("../utils/wantsJson");

const FORM_CHOICES = { categories: CATEGORIES, countries: COUNTRIES };

// Picks out only the fields a visitor may set. The owner is never one of them.
function getListingData(body = {}) {
  return {
    title: toText(body.title),
    description: toText(body.description),
    image: { url: toText(body.image?.url) },
    price: toText(body.price),
    location: toText(body.location),
    country: toText(body.country),
    category: toText(body.category),
  };
}

// GET /listings
async function index(req, res) {
  const { values, filter, sort, page: requestedPage, notices } = parseSearch(req.query);

  const [result, countries, usedCategories] = await Promise.all([
    getListingPage(filter, sort, requestedPage),
    Listing.distinct("country"),
    Listing.distinct("category"),
  ]);
  const { listings: allListings, total, page, totalPages } = result;

  // Only categories that have listings, plus a link for each that keeps the rest of the search
  const categoryLinks = CATEGORIES.filter((category) => usedCategories.includes(category)).map(
    (category) => ({ category, url: buildSearchUrl(values, { category }) })
  );

  res.render("listings/index", {
    allListings,
    total,
    page,
    totalPages,
    previousUrl: page > 1 ? buildSearchUrl(values, { page: page - 1 }) : null,
    nextUrl: page < totalPages ? buildSearchUrl(values, { page: page + 1 }) : null,
    search: values,
    isSearching: Object.keys(filter).length > 0,
    activeFilters: describeFilters(values),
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

  const error = listing.validateSync();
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

// GET /listings/:id
async function show(req, res) {
  const listing = await findListing(req.params.id);
  // Sample listings have no owner, and an owner's account may be gone
  const [host, upcoming] = await Promise.all([
    listing.owner ? User.findById(listing.owner).select(PUBLIC_USER_FIELDS) : null,
    Booking.findUpcoming(listing._id),
  ]);

  res.render("listings/show", {
    listing,
    host,
    upcoming,
    stay: parseTrip(req.query),
    isOwner: listing.isOwnedBy(req.user),
    statusMessage: STATUS_MESSAGES.get(req.query.status),
  });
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

  const error = listing.validateSync();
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
  await tryToDeleteImages(listing.images);
  res.redirect(303, req.user.isHost ? "/host/listings?status=deleted" : "/listings?status=deleted");
}

module.exports = { index, newForm, create, show, editForm, update, destroy };
