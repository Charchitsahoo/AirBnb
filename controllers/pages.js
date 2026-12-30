const Listing = require("../models/listing");
const { CATEGORIES } = require("../utils/listingOptions");
const { NEWEST_FIRST } = require("../utils/listingSearch");

const NEWEST_COUNT = 8;
const DESTINATION_COUNT = 5;

// Every country that has listings, with how many and one of their photos
function getDestinations() {
  return Listing.aggregate([
    { $match: { country: { $nin: [null, ""] } } },
    { $set: { cover: { $ifNull: [{ $arrayElemAt: ["$images.url", 0] }, "$image.url"] } } },
    { $group: { _id: "$country", count: { $sum: 1 }, image: { $first: "$cover" } } },
    { $sort: { count: -1, _id: 1 } },
    { $project: { _id: 0, country: "$_id", count: 1, image: 1 } },
  ]);
}

// GET /
async function home(req, res) {
  const [newestListings, destinations, usedCategories, total] = await Promise.all([
    Listing.find().sort(NEWEST_FIRST).limit(NEWEST_COUNT),
    getDestinations(),
    Listing.distinct("category"),
    Listing.countDocuments(),
  ]);

  res.render("pages/home", {
    newestListings,
    destinations: destinations.slice(0, DESTINATION_COUNT),
    countries: destinations.map(({ country }) => country),
    categories: CATEGORIES.filter((category) => usedCategories.includes(category)),
    total,
  });
}

// GET /help, /privacy and /terms: pages with text only
const showPage = (name) => (req, res) => res.render(`pages/${name}`);

module.exports = { home, help: showPage("help"), privacy: showPage("privacy"), terms: showPage("terms") };
