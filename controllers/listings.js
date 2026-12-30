// Express 5 passes errors thrown in async functions to the error handler,
// so these don't need try/catch.
const Listing = require("../models/listing");
const toText = require("../utils/toText");
const getValidationMessages = require("../utils/validationMessages");
const findListing = require("../utils/findListing");
const STATUS_MESSAGES = require("../utils/statusMessages");
const { CATEGORIES } = require("../utils/listingOptions");
const { parseSearch, buildPageUrl } = require("../utils/listingSearch");

const PAGE_SIZE = 12;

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

  const [total, countries] = await Promise.all([
    Listing.countDocuments(filter),
    Listing.distinct("country"),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);

  const allListings = await Listing.find(filter)
    .sort(sort)
    .skip((page - 1) * PAGE_SIZE)
    .limit(PAGE_SIZE);

  res.render("listings/index", {
    allListings,
    total,
    page,
    totalPages,
    previousUrl: page > 1 ? buildPageUrl(values, page - 1) : null,
    nextUrl: page < totalPages ? buildPageUrl(values, page + 1) : null,
    search: values,
    isSearching: Object.keys(filter).length > 0,
    notices,
    countries: countries.filter(Boolean),
    categories: CATEGORIES,
    statusMessage: STATUS_MESSAGES.get(req.query.status),
  });
}

// GET /listings/new
function newForm(req, res) {
  res.render("listings/new", { listing: {}, categories: CATEGORIES, errors: [] });
}

// POST /listings
async function create(req, res) {
  const data = getListingData(req.body);
  const listing = new Listing({ ...data, owner: req.user._id });

  const error = listing.validateSync();
  if (error) {
    // Show the form again with what was typed
    return res.status(400).render("listings/new", {
      listing: data,
      categories: CATEGORIES,
      errors: getValidationMessages(error),
    });
  }

  await listing.save();
  res.redirect(303, `/listings/${listing.id}?status=created`);
}

// GET /listings/:id
async function show(req, res) {
  const listing = await findListing(req.params.id);
  res.render("listings/show", {
    listing,
    isOwner: listing.isOwnedBy(req.user),
    statusMessage: STATUS_MESSAGES.get(req.query.status),
  });
}

// GET /listings/:id/edit
function editForm(req, res) {
  const { listing } = req; // loaded by isOwner
  res.render("listings/edit", {
    id: listing.id,
    listing,
    categories: CATEGORIES,
    errors: [],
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
      id: listing.id,
      listing: data,
      categories: CATEGORIES,
      errors: getValidationMessages(error),
    });
  }

  await listing.save();
  res.redirect(303, `/listings/${listing.id}?status=updated`);
}

// DELETE /listings/:id
async function destroy(req, res) {
  await req.listing.deleteOne(); // loaded by isOwner
  res.redirect(303, "/listings?status=deleted");
}

module.exports = { index, newForm, create, show, editForm, update, destroy };
