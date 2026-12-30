const express = require("express");
const listings = require("../controllers/listings");
const requireDatabase = require("../middleware/requireDatabase");

const router = express.Router();

router.use(requireDatabase);

router.get("/", listings.index);
router.get("/new", listings.newForm); // must come before "/:id"
router.get("/:id", listings.show);
router.post("/", listings.create);

module.exports = router;
