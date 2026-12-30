const express = require("express");
const listings = require("../controllers/listings");
const { isLoggedIn, isHost, isOwner } = require("../middleware/auth");

const router = express.Router();

// Anyone
router.get("/", listings.index);

// Hosts ("/new" must come before "/:id")
router.get("/new", isLoggedIn, isHost, listings.newForm);
router.post("/", isLoggedIn, isHost, listings.create);

// Anyone
router.get("/:id", listings.show);

// The listing's owner
router.get("/:id/edit", isLoggedIn, isOwner, listings.editForm);
router.put("/:id", isLoggedIn, isOwner, listings.update);
router.delete("/:id", isLoggedIn, isOwner, listings.destroy);

module.exports = router;
