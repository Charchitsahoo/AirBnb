// Writing, changing and deleting reviews. They are shown on the listing's page.
const mongoose = require("mongoose");
const Booking = require("../models/booking");
const Review = require("../models/review");
const AppError = require("../utils/AppError");
const findListing = require("../utils/findListing");
const { updateListingRating } = require("../utils/listingRating");
const toText = require("../utils/toText");
const findErrors = require("../utils/findErrors");
const getValidationMessages = require("../utils/validationMessages");
const { showListing } = require("./listings");

const DUPLICATE_KEY = 11000;

// Picks out only the fields that the author may set
function getReviewData(body = {}) {
  return {
    rating: toText(body.rating),
    comment: toText(body.comment).replace(/\r\n/g, "\n"), // browsers send a line break as two characters
  };
}

const showReviews = (res, listingId, status) =>
  res.redirect(303, `/listings/${listingId}?status=${status}#reviews`);

// Finds the finished stay that a review is about. The booking's ID comes from the form,
// so this makes sure that it is a stay of this guest, at this place, and that it is over.
async function findFinishedStay(req, listing) {
  const id = toText(req.body?.booking);
  const booking = mongoose.isValidObjectId(id)
    ? await Booking.findOne({ _id: id, listing: listing._id, guest: req.user._id })
    : null;
  if (!booking?.canBeReviewed()) {
    throw new AppError(403, "You can only review a place after you have stayed there.");
  }
  return booking;
}

// POST /listings/:id/reviews
async function create(req, res) {
  const listing = await findListing(req.params.id);
  if (listing.isOwnedBy(req.user)) throw new AppError(403, "You can't review your own place.");
  const booking = await findFinishedStay(req, listing);

  const data = getReviewData(req.body);
  const review = new Review({
    ...data,
    listing: listing._id,
    author: req.user._id,
    booking: booking._id,
  });
  const error = await findErrors(review);
  if (error) {
    // Show the page again with what was typed
    return showListing(req, res, {
      status: 400,
      listing,
      review: { ...data, booking: booking.id },
      reviewErrors: getValidationMessages(error),
    });
  }

  try {
    await review.save();
  } catch (err) {
    if (err.code !== DUPLICATE_KEY) throw err;
    throw new AppError(409, "You already reviewed this stay. You can change that review instead.");
  }
  await updateListingRating(listing._id);
  showReviews(res, listing.id, "review-created");
}

function showEditForm(res, status, { listing, review, errors }) {
  res.status(status).render("reviews/edit", { listing, review, errors });
}

// GET /listings/:id/reviews/:reviewId/edit
async function editForm(req, res) {
  const { review } = req; // loaded by isReviewAuthor
  const listing = await findListing(review.listing);
  showEditForm(res, 200, { listing, review, errors: [] });
}

// PUT /listings/:id/reviews/:reviewId
async function update(req, res) {
  const { review } = req; // loaded by isReviewAuthor
  const data = getReviewData(req.body);
  review.set(data);

  const error = await findErrors(review);
  if (error) {
    return showEditForm(res, 400, {
      listing: await findListing(review.listing),
      review: { ...data, id: review.id },
      errors: getValidationMessages(error),
    });
  }

  await review.save();
  await updateListingRating(review.listing);
  showReviews(res, review.listing, "review-updated");
}

// DELETE /listings/:id/reviews/:reviewId
async function destroy(req, res) {
  const { review } = req; // loaded by isReviewAuthor
  await review.deleteOne();
  await updateListingRating(review.listing);
  showReviews(res, review.listing, "review-deleted");
}

module.exports = { create, editForm, update, destroy };
