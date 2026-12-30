// Days without a time, written like "2027-01-05". In the database they are midnight UTC,
// so a booking shows the same days everywhere in the world.
const DAY = 24 * 60 * 60 * 1000; // in milliseconds
const INDIA_OFFSET = 5.5 * 60 * 60 * 1000; // the website runs on Indian time (UTC+5:30)

const toDateText = (date) => date.toISOString().slice(0, 10);

// False for things like "2027-02-30" or "tomorrow"
function isDate(text) {
  const date = new Date(text);
  return !Number.isNaN(date.getTime()) && toDateText(date) === text;
}

const today = () => toDateText(new Date(Date.now() + INDIA_OFFSET));
const addDays = (text, days) => toDateText(new Date(Date.parse(text) + days * DAY));
const countNights = (checkIn, checkOut) => Math.round((new Date(checkOut) - new Date(checkIn)) / DAY);

module.exports = { toDateText, isDate, today, addDays, countNights };
