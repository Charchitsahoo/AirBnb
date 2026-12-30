const express = require("express");
const reviews = require("../controllers/reviews");
const { isLoggedIn, isReviewAuthor } = require("../middleware/auth");

// These addresses start with /listings/:id/reviews. mergeParams passes the listing's :id on.
const router = express.Router({ mergeParams: true });

// Guests with a finished stay. The controller checks the stay.
router.post("/", isLoggedIn, reviews.create);

// The person who wrote the review
router.get("/:reviewId/edit", isLoggedIn, isReviewAuthor, reviews.editForm);
router.put("/:reviewId", isLoggedIn, isReviewAuthor, reviews.update);
router.delete("/:reviewId", isLoggedIn, isReviewAuthor, reviews.destroy);

module.exports = router;
