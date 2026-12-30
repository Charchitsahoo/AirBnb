const Listing = require("../models/listing");
const AppError = require("./AppError");

async function findListing(id) {
  const listing = await Listing.findById(id);
  if (!listing) {
    throw new AppError(404, "Listing not found");
  }
  return listing;
}

module.exports = findListing;
