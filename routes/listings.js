const express = require("express");
const listings = require("../controllers/listings");
const requireDatabase = require("../middleware/requireDatabase");

const router = express.Router();

router.use(requireDatabase);

router.get("/", listings.index);
router.post("/", listings.create);
router.get("/new", listings.newForm); // must come before "/:id"
router.get("/:id", listings.show);
router.put("/:id", listings.update);
router.delete("/:id", listings.destroy);
router.get("/:id/edit", listings.editForm);

module.exports = router;
