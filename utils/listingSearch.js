// Turns the search form's query string into a MongoDB query
const { CATEGORIES } = require("./listingOptions");
const toText = require("./toText");
const { parseTrip } = require("./trip");
const { formatPrice } = require("./viewHelpers");

const FIELDS = ["title", "location", "country", "category", "minPrice", "maxPrice", "sort"];
const TRIP_FIELDS = ["checkIn", "checkOut", "guests"]; // kept in links, but not used to filter

// _id breaks ties, so a listing never appears on two pages
const SORTS = new Map([
  ["price-asc", { price: 1, _id: -1 }],
  ["price-desc", { price: -1, _id: -1 }],
]);
const NEWEST_FIRST = { createdAt: -1, _id: -1 };

// Matches text anywhere in a field, ignoring case. Special characters are escaped
// so that they are searched for literally instead of acting as a pattern.
function containsText(text) {
  return new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

// Returns:
//   values  - what to show in the search form
//   filter  - the MongoDB filter
//   sort    - the MongoDB sort order
//   page    - the requested page number
//   notices - messages about anything that was ignored
function parseSearch(query) {
  const values = {};
  for (const field of FIELDS) {
    values[field] = toText(query[field]).slice(0, 100);
  }
  Object.assign(values, parseTrip(query));
  const filter = {};
  const notices = [];

  if (values.title) filter.title = containsText(values.title);
  if (values.location) {
    // People type either a town or a country into the search bar
    const place = containsText(values.location);
    filter.$or = [{ location: place }, { country: place }];
  }
  if (values.country) filter.country = values.country;

  if (CATEGORIES.includes(values.category)) {
    filter.category = values.category;
  } else if (values.category) {
    notices.push("The category was ignored because it does not exist.");
    values.category = "";
  }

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

  const pageText = toText(query.page);
  return {
    values,
    filter,
    sort: SORTS.get(values.sort) || NEWEST_FIRST,
    page: /^[1-9]\d*$/.test(pageText) ? Number(pageText) : 1,
    notices,
  };
}

// Link to the same search with something changed, such as { page: 2 } or { country: "" }
function buildSearchUrl(values, changes) {
  const all = { ...values, ...changes };
  const params = new URLSearchParams();
  for (const field of [...FIELDS, ...TRIP_FIELDS, "page"]) {
    if (all[field]) params.set(field, all[field]);
  }
  return params.size > 0 ? `/listings?${params}` : "/listings";
}

// What the results are filtered by, each with a link that removes it
function describeFilters(values) {
  const labels = {
    location: `Place: ${values.location}`,
    title: `Name: ${values.title}`,
    country: values.country,
    minPrice: `From ${formatPrice(Number(values.minPrice))}`,
    maxPrice: `Up to ${formatPrice(Number(values.maxPrice))}`,
  };
  return Object.keys(labels)
    .filter((field) => values[field])
    .map((field) => ({ label: labels[field], removeUrl: buildSearchUrl(values, { [field]: "" }) }));
}

module.exports = { parseSearch, buildSearchUrl, describeFilters, NEWEST_FIRST };
