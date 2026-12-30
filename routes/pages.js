const express = require("express");
const pages = require("../controllers/pages");

const router = express.Router();

router.get("/", pages.home);
router.get("/help", pages.help);
router.get("/privacy", pages.privacy);
router.get("/terms", pages.terms);

module.exports = router;
