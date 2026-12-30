// Express 5 passes errors thrown in async functions to the error handler,
// so these don't need try/catch.
const Listing = require("../models/listing");
const AppError = require("../utils/AppError");
const toText = require("../utils/toText");
const getValidationMessages = require("../utils/validationMessages");
const { CATEGORIES } = require("../utils/listingOptions");
const { parseSearch, buildPageUrl } = require("../utils/listingSearch");

const PAGE_SIZE = 12;

// Shown after a redirect such as /listings?status=deleted
const STATUS_MESSAGES = new Map([
  ["created", "Your listing was created."],
  ["updated", "Your changes were saved."],
  ["deleted", "The listing was deleted."],
]);

async function findListing(id) {
  const listing = await Listing.findById(id);
  if (!listing) {
    throw new AppError(404, "Listing not found");
  }
  return listing;
}

// Picks out only the fields a visitor may set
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
  const listing = new Listing(data);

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
    statusMessage: STATUS_MESSAGES.get(req.query.status),
  });
}

// GET /listings/:id/edit
async function editForm(req, res) {
  const listing = await findListing(req.params.id);
  res.render("listings/edit", {
    id: listing.id,
    listing,
    categories: CATEGORIES,
    errors: [],
  });
}

// PUT /listings/:id
async function update(req, res) {
  const listing = await findListing(req.params.id);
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
  const listing = await findListing(req.params.id);
  await listing.deleteOne();
  res.redirect(303, "/listings?status=deleted");
}

module.exports = { index, newForm, create, show, editForm, update, destroy };
