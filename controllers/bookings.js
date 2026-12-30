// Booking a stay, and what guests and hosts do with a booking afterwards
const Booking = require("../models/booking");
const Review = require("../models/review");
const User = require("../models/user");
const AppError = require("../utils/AppError");
const { parseStay, getDateError, getStayErrors, getTotalPrice } = require("../utils/bookingRules");
const { countNights } = require("../utils/dates");
const findListing = require("../utils/findListing");
const getPage = require("../utils/getPage");
const { parseSearch, NEWEST_FIRST } = require("../utils/listingSearch");
const { PUBLIC_USER_FIELDS } = require("../utils/profileRules");
const STATUS_MESSAGES = require("../utils/statusMessages");
const toText = require("../utils/toText");

const DUPLICATE_KEY = 11000;
const WITH_LISTING = { path: "listing" };
const WITH_GUEST = { path: "guest", select: PUBLIC_USER_FIELDS };
const WITH_HOST = { path: "host", select: PUBLIC_USER_FIELDS };

// The message for pages that are opened after a change, such as /bookings?status=booking-cancelled
function getFlash(req) {
  const { status } = req.query;
  return {
    statusMessage: STATUS_MESSAGES.get(status),
    flashType: status === "booking-closed" ? "error" : "success",
  };
}

// ---------- Making a booking ----------

async function findBookableListing(req) {
  const listing = await findListing(req.params.id);
  if (listing.isOwnedBy(req.user)) throw new AppError(403, "You can't book your own place.");

  // Sample listings have no owner, and nobody could answer a request for them
  const host = listing.owner ? await User.findById(listing.owner).select(PUBLIC_USER_FIELDS) : null;
  if (!host || listing.price == null) throw new AppError(409, "This place can't be booked yet.");
  return { listing, host };
}

// Says why the dates aren't free, or nothing if they are
async function getTakenError(listing, stay, user) {
  const taken = await Booking.findOverlap(listing._id, stay.checkIn, stay.checkOut);
  if (!taken) return;
  return taken.guest.equals(user._id)
    ? "You already have a booking here for some of these nights. You can see it under Your bookings."
    : "Some of these nights are already booked. Please choose other dates.";
}

// The page to check a stay before sending the request
async function showForm(res, status, { listing, host, stay, errors }) {
  const nights = getDateError(stay) ? 0 : countNights(stay.checkIn, stay.checkOut);
  res.status(status).render("bookings/new", {
    listing,
    host,
    stay,
    errors,
    nights,
    totalPrice: getTotalPrice(listing.price, nights),
    upcoming: await Booking.findUpcoming(listing._id),
  });
}

// GET /listings/:id/book
async function bookForm(req, res) {
  const { listing, host } = await findBookableListing(req);
  const stay = parseStay(req.query);

  let errors = [];
  if (stay.checkIn || stay.checkOut) {
    errors = getStayErrors(stay, listing.maxGuests);
    if (errors.length === 0) errors = [await getTakenError(listing, stay, req.user)].filter(Boolean);
  }
  await showForm(res, 200, { listing, host, stay, errors });
}

// POST /listings/:id/book
async function create(req, res) {
  const { listing, host } = await findBookableListing(req);
  const stay = parseStay(req.body);
  const refuse = (status, errors) => showForm(res, status, { listing, host, stay, errors });

  const errors = getStayErrors(stay, listing.maxGuests);
  if (errors.length > 0) return refuse(400, errors);

  const taken = await getTakenError(listing, stay, req.user);
  if (taken) return refuse(409, [taken]);

  const booking = new Booking({
    listing: listing._id,
    guest: req.user._id,
    host: host._id,
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    numberOfGuests: stay.guests,
    pricePerNight: listing.price, // always from the database, never from the form
  });
  await booking.validate(); // also works out the total

  // The total that the guest saw is only compared, never used. If it is different, for example
  // because the host just changed the price, the guest should see the right one first.
  if (Number(toText(req.body.shownTotal)) !== booking.totalPrice) {
    return refuse(409, ["The total has changed. Please check it and send your request again."]);
  }

  try {
    await booking.save();
  } catch (err) {
    if (err.code !== DUPLICATE_KEY) throw err;
    // Someone else booked in the last moment: the unique index caught it
    return refuse(409, ["These nights were just booked by someone else. Please choose other dates."]);
  }
  res.redirect(303, `/bookings/${booking.id}?status=booking-requested`);
}

// ---------- Looking at bookings ----------

// Loads a booking for its guest or its host. For everyone else it doesn't exist.
async function findBooking(req) {
  const booking = await Booking.findById(req.params.id);
  const isGuest = Boolean(booking?.guest.equals(req.user._id));
  const isHost = Boolean(booking?.host.equals(req.user._id));
  if (!isGuest && !isHost) throw new AppError(404, "Booking not found");
  return { booking, isGuest, isHost };
}

// One page of bookings, with a tab for each status
async function showList(req, res, { view, url, whose, populate }) {
  await Booking.completePastStays();
  const requested = toText(req.query.show);
  const show = Booking.STATUSES.includes(requested) ? requested : "";

  const [result, groups] = await Promise.all([
    getPage(Booking, {
      filter: show ? { ...whose, status: show } : whose,
      sort: NEWEST_FIRST,
      requestedPage: parseSearch(req.query).page,
      populate,
    }),
    Booking.aggregate([{ $match: whose }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);

  const { items: bookings, total, page, totalPages } = result;
  const countOf = (status) => groups.find(({ _id }) => _id === status)?.count || 0;
  const pageUrl = (number) => `${url}?${new URLSearchParams({ ...(show && { show }), page: number })}`;

  res.render(view, {
    bookings,
    total,
    page,
    totalPages,
    show,
    tabs: [
      { label: "All", count: groups.reduce((sum, { count }) => sum + count, 0), url, isCurrent: !show },
      ...Booking.STATUSES.map((status) => ({
        label: status,
        count: countOf(status),
        url: `${url}?show=${status}`,
        isCurrent: status === show,
      })),
    ],
    previousUrl: page > 1 ? pageUrl(page - 1) : null,
    nextUrl: page < totalPages ? pageUrl(page + 1) : null,
    ...getFlash(req),
  });
}

// GET /bookings
function guestBookings(req, res) {
  return showList(req, res, {
    view: "bookings/index",
    url: "/bookings",
    whose: { guest: req.user._id },
    populate: [WITH_LISTING, WITH_HOST],
  });
}

// GET /host/bookings
function hostBookings(req, res) {
  return showList(req, res, {
    view: "host/host-bookings",
    url: "/host/bookings",
    whose: { host: req.user._id },
    populate: [WITH_LISTING, WITH_GUEST],
  });
}

// GET /bookings/:id
async function show(req, res) {
  await Booking.completePastStays();
  const { booking, isHost } = await findBooking(req);
  const [review] = await Promise.all([
    Review.findOne({ booking: booking._id }),
    booking.populate([WITH_LISTING, WITH_GUEST, WITH_HOST]),
  ]);
  res.render("bookings/show", { booking, isHost, review, ...getFlash(req) });
}

// ---------- Changing a booking ----------

// Only changes the status if it is still the one we saw. If the guest cancels while
// the host confirms, the first one counts and the other one gets a message.
async function changeStatus(booking, status) {
  const result = await Booking.updateOne({ _id: booking._id, status: booking.status }, { status });
  return result.modifiedCount === 1;
}

// POST /bookings/:id/cancel
async function cancel(req, res) {
  const { booking, isGuest } = await findBooking(req);
  if (!isGuest) throw new AppError(403, "Only the guest can cancel this booking");

  const isDone = booking.canBeCancelled() && (await changeStatus(booking, "cancelled"));
  res.redirect(303, `/bookings/${booking.id}?status=${isDone ? "booking-cancelled" : "booking-closed"}`);
}

async function answer(req, res, { status, isAllowed }) {
  const { booking, isHost } = await findBooking(req);
  if (!isHost) throw new AppError(403, "Only the host of this place can answer this request");

  const isDone = isAllowed(booking) && (await changeStatus(booking, status));
  res.redirect(303, `/bookings/${booking.id}?status=${isDone ? `booking-${status}` : "booking-closed"}`);
}

// POST /host/bookings/:id/confirm
function confirm(req, res) {
  return answer(req, res, { status: "confirmed", isAllowed: (booking) => booking.canBeConfirmed() });
}

// POST /host/bookings/:id/reject
function reject(req, res) {
  return answer(req, res, { status: "rejected", isAllowed: (booking) => booking.status === "pending" });
}

module.exports = { bookForm, create, guestBookings, hostBookings, show, cancel, confirm, reject };
