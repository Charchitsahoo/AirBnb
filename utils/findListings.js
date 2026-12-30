const Booking = require("../models/booking");
const getListingPage = require("./listingPage");
const { parseSearch } = require("./listingSearch");

// Runs a search, for the search page and the API. Returns one page of listings together with
// what parseSearch understood.
async function findListings(query) {
  const { values, filter, dates, sort, page, notices } = parseSearch(query);
  if (dates) {
    filter._id = { $nin: await Booking.findBookedListings(dates.checkIn, dates.checkOut) };
  }
  return { ...(await getListingPage(filter, sort, page)), values, dates, notices };
}

module.exports = findListings;
