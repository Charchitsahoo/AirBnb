// Functions that every page can use, such as <%- icon("pin") %>
const { CATEGORY_LABELS } = require("./listingOptions");
const { photoUrl, photoSizes } = require("./photoUrl");

// The icons are drawn in public/images/icons.svg. Only pass fixed names, never user input.
function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="/images/icons.svg#${name}"></use></svg>`;
}

function categoryLabel(category) {
  return CATEGORY_LABELS[category] || category;
}

function formatPrice(price) {
  return `₹${price.toLocaleString("en-IN")}`;
}

// Such as "December 2026"
function formatMonth(date) {
  return date.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

// Such as "3 listings"
function count(number, word) {
  return `${number.toLocaleString("en-IN")} ${word}${number === 1 ? "" : "s"}`;
}

module.exports = { icon, categoryLabel, formatPrice, formatMonth, count, photoUrl, photoSizes };
