const express = require("express");
const api = require("../controllers/api");

const router = express.Router();

router.get("/session", api.session);
router.get("/listings", api.listings);
router.get("/listings/saved", api.savedListings); // must come before "/:id"
router.get("/listings/:id", api.listing);
router.get("/listings/:id/reviews", api.reviews);
router.use(api.notFound);

module.exports = router;
