const Listing = require("../models/listing");

// The lowest and highest price of all listings, to give people an idea in the price filter
async function getPriceRange() {
  const [cheapest, dearest] = await Promise.all(
    [1, -1].map((order) => Listing.findOne({ price: { $gte: 0 } }).sort({ price: order }).select("price"))
  );
  return { lowest: cheapest?.price, highest: dearest?.price };
}

module.exports = getPriceRange;
