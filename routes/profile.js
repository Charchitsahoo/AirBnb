const express = require("express");
const profile = require("../controllers/profile");
const { isLoggedIn } = require("../middleware/auth");

const router = express.Router();

router.use(isLoggedIn);

router.get("/", profile.show);
router.get("/edit", profile.editForm);
router.put("/", profile.update);

module.exports = router;
