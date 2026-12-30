// Fixed values shared by the listing model, search and forms
const CATEGORIES = [
  "Beach",
  "City",
  "Countryside",
  "Historic",
  "Island",
  "Lake",
  "Mountain",
  "Nature",
  "Other",
];
const DEFAULT_CATEGORY = "Other";

// How each category is written on the pages. The names above are what the database stores.
const CATEGORY_LABELS = {
  Beach: "Beachfront",
  City: "City stays",
  Countryside: "Countryside",
  Historic: "Historic homes",
  Island: "Islands",
  Lake: "Lakefront",
  Mountain: "Mountains",
  Nature: "Nature",
  Other: "Other stays",
};

const DEFAULT_IMAGE_URL =
  "https://images.unsplash.com/photo-1561045439-ce8ec5bc42f8?auto=format&fit=crop&w=800&q=60";

module.exports = { CATEGORIES, CATEGORY_LABELS, DEFAULT_CATEGORY, DEFAULT_IMAGE_URL };
