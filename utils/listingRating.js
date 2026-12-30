// The average rating of a listing. It is always worked out from the real reviews.
const Listing = require("../models/listing");
const Review = require("../models/review");

// Counts the reviews of a listing for each number of stars. MongoDB does the counting,
// so no reviews are loaded. Returns { average, count, stars: [{ stars: 5, count: 2 }, ...] }.
async function getRatingSummary(listingId) {
  const groups = await Review.aggregate([
    { $match: { listing: listingId } },
    { $group: { _id: "$rating", count: { $sum: 1 } } },
  ]);
  const stars = [5, 4, 3, 2, 1].map((number) => ({
    stars: number,
    count: groups.find(({ _id }) => _id === number)?.count || 0,
  }));

  const count = stars.reduce((sum, group) => sum + group.count, 0);
  const total = stars.reduce((sum, group) => sum + group.stars * group.count, 0);
  // Two decimals, so that the number people see is the same one that is filtered and sorted by
  const average = count > 0 ? Math.round((total / count) * 100) / 100 : 0;
  return { average, count, stars };
}

// Saves the average on the listing, so that search can filter and sort by it. Call this after
// every change to a review.
//
// Two reviews can arrive at the same moment, and the slower one must not save an older average
// over a newer one. So this only saves if nobody else did since we started, and otherwise
// counts again.
async function updateListingRating(listingId) {
  while (true) {
    const listing = await Listing.findById(listingId).select("ratingVersion").lean();
    if (!listing) return; // it was deleted in the meantime

    const { average, count } = await getRatingSummary(listing._id);
    const change = count > 0 ? { $set: { rating: { average, count } } } : { $unset: { rating: 1 } };
    const result = await Listing.updateOne(
      { _id: listing._id, ratingVersion: listing.ratingVersion ?? null }, // null also matches "not there"
      { ...change, $inc: { ratingVersion: 1 } },
      { timestamps: false } // the host didn't change the listing, so updatedAt stays the same
    );
    if (result.matchedCount === 1) return;
  }
}

module.exports = { getRatingSummary, updateListingRating };
