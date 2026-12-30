// The dates and guests someone picked in the search bar. They are carried from page to page
// to fill in the booking form. They don't filter the search results.
const { isDate } = require("./dates");
const toText = require("./toText");

const MAX_GUESTS = 16;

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
