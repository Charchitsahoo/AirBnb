const Listing = require("../models/listing");
const getPage = require("./getPage");

// Loads one page of the listings that match a filter
async function getListingPage(filter, sort, requestedPage) {
  const { items, ...rest } = await getPage(Listing, { filter, sort, requestedPage });
  return { listings: items, ...rest };
}

module.exports = getListingPage;
