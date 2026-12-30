// Functions that every page can use, such as <%- icon("pin") %>
const { today, toDateText } = require("./dates");
const { CATEGORY_LABELS } = require("./listingOptions");
const { toRupees } = require("./paymentRules");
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

// Such as "5.0" or "4.67"
function formatRating(average) {
  return average.toLocaleString("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

// Such as "December 2026"
function formatMonth(date) {
  return date.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

// Such as "Tue, 5 Jan 2027". The dates of a booking are stored as midnight UTC.
function formatDate(date, timeZone = "UTC") {
  const options = { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone };
  return date.toLocaleDateString("en-GB", options);
}

// Such as "5 Jan – 8 Jan 2027". The year is only repeated if it changes.
function formatStay(checkIn, checkOut) {
  const format = (date, year) =>
    date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year, timeZone: "UTC" });
  const isSameYear = checkIn.getUTCFullYear() === checkOut.getUTCFullYear();
  return `${format(checkIn, isSameYear ? undefined : "numeric")} – ${format(checkOut, "numeric")}`;
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// Such as "3 listings"
function count(number, word) {
  return `${number.toLocaleString("en-IN")} ${word}${number === 1 ? "" : "s"}`;
}

module.exports = {
  icon,
  categoryLabel,
  capitalize,
  count,
  formatDate,
  formatMonth,
  formatPrice,
  formatRating,
  formatStay,
  photoSizes,
  photoUrl,
  toDateText,
  toRupees,
  today,
};
