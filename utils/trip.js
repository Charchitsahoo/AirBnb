// The dates and guests someone picked in the search bar. They are carried from page to page
// to estimate a total price. They don't filter anything: there are no bookings yet.
const toText = require("./toText");

const MAX_GUESTS = 16;

function isDate(text) {
  const date = new Date(text);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

// Anything that isn't valid is left blank
function parseTrip(query) {
  const checkIn = toText(query.checkIn);
  const checkOut = toText(query.checkOut);
  const guests = Number(toText(query.guests));

  const trip = { checkIn: "", checkOut: "", guests: "" };
  if (isDate(checkIn)) trip.checkIn = checkIn;
  if (isDate(checkOut) && checkOut > trip.checkIn) trip.checkOut = checkOut;
  if (Number.isInteger(guests) && guests >= 1 && guests <= MAX_GUESTS) trip.guests = String(guests);
  return trip;
}

// Puts the trip in a link, such as "?checkIn=2027-01-05&guests=2". Blank if nothing was picked.
function toTripQuery({ checkIn, checkOut, guests }) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries({ checkIn, checkOut, guests })) {
    if (value) params.set(name, value);
  }
  return params.size > 0 ? `?${params}` : "";
}

module.exports = { MAX_GUESTS, parseTrip, toTripQuery };
