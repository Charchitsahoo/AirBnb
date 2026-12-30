// Turns the search form's query string into a MongoDB query
const { getDateError } = require("./bookingRules");
const { CATEGORIES } = require("./listingOptions");
const parsePage = require("./parsePage");
const toText = require("./toText");
const { MAX_GUESTS, parseTrip } = require("./trip");
const { categoryLabel, count, formatPrice, formatStay } = require("./viewHelpers");

const TEXT_FIELDS = [
  "title",
  "description",
  "location",
  "country",
  "category",
  "minPrice",
  "maxPrice",
  "minRating",
  "sort",
];
const TRIP_FIELDS = ["checkIn", "checkOut", "guests"];

const MIN_RATINGS = ["4.5", "4", "3", "2", "1"]; // the choices for "rated at least"

// _id breaks ties, so a listing never appears on two pages
const NEWEST_FIRST = { createdAt: -1, _id: -1 };
const SORTS = new Map([
  ["price-asc", { price: 1, _id: -1 }],
  ["price-desc", { price: -1, _id: -1 }],
  // Of two places with the same average, the one with more reviews comes first.
  // Places without reviews come last.
  ["rating", { "rating.average": -1, "rating.count": -1, ...NEWEST_FIRST }],
]);

// Matches text anywhere in a field, ignoring case. Special characters are escaped
// so that they are searched for literally instead of acting as a pattern.
function containsText(text) {
  return new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

// Each of the functions below reads one kind of filter. A value that makes no sense is
// removed from "values", and "notices" gets a message that says so.

function addTextFilters({ values, filter }) {
  if (values.title) filter.title = containsText(values.title);
  if (values.description) filter.description = containsText(values.description);
  if (values.country) filter.country = values.country;
  if (values.location) {
    // People type either a town or a country into the search bar
    const place = containsText(values.location);
    filter.$or = [{ location: place }, { country: place }];
  }
}

function addCategoryFilter({ values, filter, notices }) {
  if (CATEGORIES.includes(values.category)) {
    filter.category = values.category;
  } else if (values.category) {
    notices.push("The category was ignored because it does not exist.");
    values.category = "";
  }
}

function addPriceFilter({ values, filter, notices }) {
  const price = {};
  const priceLimits = [
    ["minPrice", "$gte", "minimum"],
    ["maxPrice", "$lte", "maximum"],
  ];
  for (const [field, operator, label] of priceLimits) {
    if (!values[field]) continue;
    const amount = Number(values[field]);
    if (Number.isFinite(amount) && amount >= 0) {
      price[operator] = amount;
    } else {
      notices.push(`The ${label} price was ignored because it is not a valid price.`);
      values[field] = "";
    }
  }
  if (price.$gte > price.$lte) {
    notices.push("The minimum price is higher than the maximum price.");
  }
  if (Object.keys(price).length > 0) filter.price = price;
}

function addRatingFilter({ values, filter, notices }) {
  if (MIN_RATINGS.includes(values.minRating)) {
    filter["rating.average"] = { $gte: Number(values.minRating) };
  } else if (values.minRating) {
    notices.push("The rating was ignored because it is not one of the choices.");
    values.minRating = "";
  }
}

function addGuestsFilter({ query, values, filter, notices }) {
  if (toText(query.guests) && !values.guests) {
    notices.push(`The guests were ignored. Choose between 1 and ${MAX_GUESTS}.`);
  }
  // "Not fewer than" also finds listings from before maxGuests existed, which have no limit
  // of their own. "At least" would leave them out.
  if (values.guests) filter.maxGuests = { $not: { $lt: Number(values.guests) } };
}

// Dates only filter the results if a stay on these dates could really be booked. Which
// listings are free is in the bookings, so the controller looks that up.
function readDates({ query, values, notices }) {
  const typed = { checkIn: toText(query.checkIn), checkOut: toText(query.checkOut) };
  if (!typed.checkIn && !typed.checkOut) return null;

  const error = getDateError(typed);
  if (!error) return typed;

  notices.push(`${error} The results aren't filtered by date.`);
  // Keep a single date, because the other one can still be added
  if (typed.checkIn && typed.checkOut) Object.assign(values, { checkIn: "", checkOut: "" });
  return null;
}

// Returns:
//   values  - what to show in the search form
//   filter  - the MongoDB filter
//   dates   - { checkIn, checkOut } if only free places should be shown, otherwise null
//   sort    - the MongoDB sort order
//   page    - the requested page number
//   notices - messages about anything that was ignored
function parseSearch(query) {
  // toText only lets plain text through, so nobody can send a MongoDB query such as { $ne: "" }
  const values = {};
  for (const field of TEXT_FIELDS) {
    values[field] = toText(query[field]).slice(0, 100);
  }
  Object.assign(values, parseTrip(query));
  if (!SORTS.has(values.sort)) values.sort = "";

  const search = { query, values, filter: {}, notices: [] };
  addTextFilters(search);
  addCategoryFilter(search);
  addPriceFilter(search);
  addRatingFilter(search);
  addGuestsFilter(search);

  return {
    values,
    filter: search.filter,
    dates: readDates(search),
    sort: SORTS.get(values.sort) || NEWEST_FIRST,
    page: parsePage(query.page),
    notices: search.notices,
  };
}

// Link to the same search with something changed, such as { page: 2 } or { country: "" }
function buildSearchUrl(values, changes) {
  const all = { ...values, ...changes };
  const params = new URLSearchParams();
  for (const field of [...TEXT_FIELDS, ...TRIP_FIELDS, "page"]) {
    if (all[field]) params.set(field, all[field]);
  }
  return params.size > 0 ? `/listings?${params}` : "/listings";
}

// What the results are filtered by, each with a link that removes it
function describeFilters(values, dates) {
  const filters = [
    [values.category && categoryLabel(values.category), "category"],
    [values.location && `Place: ${values.location}`, "location"],
    [dates && formatStay(new Date(dates.checkIn), new Date(dates.checkOut)), "checkIn", "checkOut"],
    [values.guests && count(Number(values.guests), "guest"), "guests"],
    [values.title && `Name: ${values.title}`, "title"],
    [values.description && `Description: ${values.description}`, "description"],
    [values.country, "country"],
    [values.minPrice && `From ${formatPrice(Number(values.minPrice))}`, "minPrice"],
    [values.maxPrice && `Up to ${formatPrice(Number(values.maxPrice))}`, "maxPrice"],
    [values.minRating && `Rated ${values.minRating} or higher`, "minRating"],
  ];
  return filters
    .filter(([label]) => label)
    .map(([label, ...fields]) => ({
      label,
      removeUrl: buildSearchUrl(values, Object.fromEntries(fields.map((field) => [field, ""]))),
    }));
}

module.exports = { MIN_RATINGS, NEWEST_FIRST, parseSearch, buildSearchUrl, describeFilters };
