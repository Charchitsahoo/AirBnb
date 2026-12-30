const Listing = require("../models/listing");

const PAGE_SIZE = 12;

// Loads one page of the listings that match a filter. A page past the end gives the last page.
async function getListingPage(filter, sort, requestedPage) {
  const total = await Listing.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);

  const listings = await Listing.find(filter)
    .sort(sort)
    .skip((page - 1) * PAGE_SIZE)
    .limit(PAGE_SIZE);

  return { listings, total, page, totalPages };
}

module.exports = getListingPage;
