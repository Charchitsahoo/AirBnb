// What makes a stay valid, and what it costs. The pages help people to choose,
// but only the checks on the server count.
const { isDate, today, addDays, countNights } = require("./dates");
const toText = require("./toText");

const MAX_NIGHTS = 90;
const MAX_DAYS_AHEAD = 365;

// Reads the dates and guests from a form or an address. Prices are never read.
function parseStay(input = {}) {
  return {
    checkIn: toText(input.checkIn),
    checkOut: toText(input.checkOut),
    guests: toText(input.guests),
  };
}

function getDateError({ checkIn, checkOut }) {
  if (!isDate(checkIn) || !isDate(checkOut)) return "Choose a check-in date and a check-out date.";
  if (checkIn < today()) return "Check-in can't be in the past.";
  if (checkOut <= checkIn) return "Check-out must be after check-in.";
  if (countNights(checkIn, checkOut) > MAX_NIGHTS) return `A stay can be up to ${MAX_NIGHTS} nights.`;
  if (checkIn > addDays(today(), MAX_DAYS_AHEAD)) return "Check-in can be up to a year from now.";
}

function getGuestsError({ guests }, maxGuests) {
  const number = Number(guests);
  if (!Number.isInteger(number) || number < 1) return "Choose how many guests are coming.";
  if (number > maxGuests) {
    return `This place has room for up to ${maxGuests} ${maxGuests === 1 ? "guest" : "guests"}.`;
  }
}

// maxGuests is how many people the listing has room for
function getStayErrors(stay, maxGuests) {
  return [getDateError(stay), getGuestsError(stay, maxGuests)].filter(Boolean);
}

// Rounded to two decimals, because 0.1 x 3 is 0.30000000000000004 in JavaScript
const getTotalPrice = (pricePerNight, nights) => Math.round(pricePerNight * nights * 100) / 100;

module.exports = { MAX_NIGHTS, parseStay, getDateError, getStayErrors, getTotalPrice };
