const User = require("../models/user");
const toText = require("../utils/toText");
const findErrors = require("../utils/findErrors");
const getValidationMessages = require("../utils/validationMessages");
const STATUS_MESSAGES = require("../utils/statusMessages");

const DUPLICATE_KEY = 11000;
const USERNAME_TAKEN = "That username is already taken";

// Picks out only the fields people may change themselves. Email, password and
// account type are left out on purpose, so sending them does nothing.
function getProfileData(body = {}) {
  return {
    fullName: toText(body.fullName),
    username: toText(body.username),
    phoneNumber: toText(body.phoneNumber),
    bio: toText(body.bio),
    profileImage: toText(body.profileImage),
  };
}

// GET /profile
async function show(req, res) {
  res.render("profile/profile", {
    user: req.user,
    loginMethods: await User.getLoginMethods(req.user._id),
    statusMessage: STATUS_MESSAGES.get(req.query.status),
  });
}

// GET /profile/edit
function editForm(req, res) {
  res.render("profile/edit-profile", { profile: req.user, errors: [] });
}

// PUT /profile
async function update(req, res) {
  const profile = getProfileData(req.body);
  const showErrors = (status, errors) =>
    res.status(status).render("profile/edit-profile", { profile, errors });

  // Always the logged-in user, never an id from the request. A fresh copy keeps
  // unsaved changes out of req.user, which the navigation bar shows.
  const user = await User.findById(req.user._id);
  user.set(profile);

  const error = await findErrors(user);
  if (error) return showErrors(400, getValidationMessages(error));

  const taken = await User.exists({ username: user.username, _id: { $ne: user._id } });
  if (taken) return showErrors(409, [USERNAME_TAKEN]);

  try {
    await user.save();
  } catch (err) {
    // Someone else took the name in the last moment: the unique index caught it
    if (err.code === DUPLICATE_KEY) return showErrors(409, [USERNAME_TAKEN]);
    throw err;
  }
  res.redirect(303, "/profile?status=profile-updated");
}

module.exports = { show, editForm, update };
