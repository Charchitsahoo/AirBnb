// Express 5 passes errors thrown in async functions to the error handler,
// so these don't need try/catch.
const Listing = require("../models/listing");
const AppError = require("../utils/AppError");

// GET /listings
async function index(req, res) {
  const allListings = await Listing.find({});
  res.render("listings/index", { allListings });
}

// GET /listings/new
function newForm(req, res) {
  res.render("listings/new");
}

// GET /listings/:id
async function show(req, res) {
  const listing = await Listing.findById(req.params.id);
  if (!listing) {
    throw new AppError(404, "Listing not found");
  }
  res.render("listings/show", { listing });
}

// POST /listings
async function create(req, res) {
  const { title, description, image, price, country, location } = req.body || {};
  await Listing.create({
    title,
    description,
    image: image?.url ? image : undefined, // blank URL -> use the default image
    price,
    country,
    location,
  });
  res.redirect("/listings");
}

module.exports = { index, newForm, show, create };
