const express = require("express");
const listings = require("../controllers/listings");
const { isLoggedIn, isOwner } = require("../middleware/auth");

const router = express.Router();

// Anyone
router.get("/", listings.index);

// Logged-in users ("/new" must come before "/:id")
router.get("/new", isLoggedIn, listings.newForm);
router.post("/", isLoggedIn, listings.create);

// Anyone
router.get("/:id", listings.show);

// The listing's owner
router.get("/:id/edit", isLoggedIn, isOwner, listings.editForm);
router.put("/:id", isLoggedIn, isOwner, listings.update);
router.delete("/:id", isLoggedIn, isOwner, listings.destroy);

module.exports = router;
