// Fixed values shared by the listing model, search and forms
const CATEGORIES = [
  "Beach",
  "Mountain",
  "View",
  "Cabin",
  "Villa",
  "Apartment",
  "Luxury",
  "City",
  "Countryside",
  "Historic",
  "Island",
  "Lake",
  "Nature",
  "Other",
];
const DEFAULT_CATEGORY = "Other";

// How each category is written on the pages. The names above are what the database stores.
const CATEGORY_LABELS = {
  Apartment: "Apartments",
  Beach: "Beachfront",
  Cabin: "Cabins",
  City: "City stays",
  Countryside: "Countryside",
  Historic: "Historic homes",
  Island: "Islands",
  Lake: "Lakefront",
  Luxury: "Luxury",
  Mountain: "Mountains",
  Nature: "Nature",
  Other: "Other stays",
  View: "Amazing views",
  Villa: "Villas",
};

const DEFAULT_IMAGE_URL =
  "https://images.unsplash.com/photo-1561045439-ce8ec5bc42f8?auto=format&fit=crop&w=800&q=60";

module.exports = { CATEGORIES, CATEGORY_LABELS, DEFAULT_CATEGORY, DEFAULT_IMAGE_URL };
