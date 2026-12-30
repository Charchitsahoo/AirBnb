// How long unpaid bookings hold their dates, and how money is counted
const MINUTE = 60 * 1000; // in milliseconds

const HOLD_MINUTES = 15; // the time a guest has to pay
const GRACE_MINUTES = 3; // the dates stay held a bit longer, for a payment that is just going through
const MIN_PRICE = 1; // Razorpay takes no less than ₹1, so cheaper places are booked without paying

const getHoldEnd = () => new Date(Date.now() + HOLD_MINUTES * MINUTE);

// Unpaid bookings whose time ended before this moment no longer hold their dates
const getReleaseTime = () => new Date(Date.now() - GRACE_MINUTES * MINUTE);

// Razorpay counts in paise: ₹1,200 is 120000. Whole numbers can be compared exactly.
const toPaise = (rupees) => Math.round(rupees * 100);
const toRupees = (paise) => paise / 100;

module.exports = {
  HOLD_MINUTES,
  GRACE_MINUTES,
  MIN_PRICE,
  getHoldEnd,
  getReleaseTime,
  toPaise,
  toRupees,
};
