const Review = require("../models/review");
const getPage = require("./getPage");
const { NEWEST_FIRST } = require("./listingSearch");
const parsePage = require("./parsePage");
const { PUBLIC_USER_FIELDS } = require("./profileRules");

const REVIEWS_PER_PAGE = 6;

// Loads one page of a listing's reviews, newest first
function getReviewPage(listingId, requestedPage) {
  return getPage(Review, {
    filter: { listing: listingId },
    sort: NEWEST_FIRST,
    requestedPage: parsePage(requestedPage),
    pageSize: REVIEWS_PER_PAGE,
    populate: { path: "author", select: PUBLIC_USER_FIELDS },
  });
}

module.exports = getReviewPage;
