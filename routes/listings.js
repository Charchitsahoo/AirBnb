const express = require("express");
const bookings = require("../controllers/bookings");
const images = require("../controllers/images");
const listings = require("../controllers/listings");
const { isLoggedIn, isHost, isOwner } = require("../middleware/auth");
const { limitBookings, limitUploads } = require("../middleware/rateLimits");
const { requireImageStorage, receiveImages } = require("../middleware/receiveImages");
const { MAX_IMAGES } = require("../utils/imageRules");
const reviewRoutes = require("./reviews");

const router = express.Router();

// Anyone
router.get("/", listings.index);

// Hosts ("/new" must come before "/:id")
router.get("/new", isLoggedIn, isHost, listings.newForm);
router.post("/", isLoggedIn, isHost, listings.create);

// Anyone
router.get("/:id", listings.show);

// Anyone with an account, except the owner
router.get("/:id/book", isLoggedIn, bookings.bookForm);
router.post("/:id/book", isLoggedIn, limitBookings, bookings.create);

// Reviews from guests who stayed there
router.use("/:id/reviews", reviewRoutes);

// The listing's owner
router.get("/:id/edit", isLoggedIn, isOwner, listings.editForm);
router.put("/:id", isLoggedIn, isOwner, listings.update);
router.delete("/:id", isLoggedIn, isOwner, listings.destroy);

// The listing's photos, also only for its owner. Files are read after those checks.
const canChangePhotos = [isLoggedIn, isOwner, requireImageStorage];
router.post("/:id/images", canChangePhotos, limitUploads, receiveImages("images", MAX_IMAGES), images.add);
router.put("/:id/images/:imageId", canChangePhotos, limitUploads, receiveImages("image", 1), images.replace);
router.delete("/:id/images/:imageId", canChangePhotos, images.remove);

module.exports = router;
