const User = require("../models/user");
const toText = require("../utils/toText");
const findErrors = require("../utils/findErrors");
const getValidationMessages = require("../utils/validationMessages");
const STATUS_MESSAGES = require("../utils/statusMessages");
const { SESSION_COOKIE, cookieOptions } = require("../config/session");
const { getPendingGoogle, linkGoogle } = require("../utils/googleAccounts");

const DUPLICATE_KEY = 11000;
const GOOGLE_PROBLEMS = ["google-failed", "google-unverified", "google-other"]; // shown in red

// Unlike toText, this keeps spaces, because they can be part of a password
function toPassword(value) {
  return typeof value === "string" ? value : "";
}

// Starts a new session for the user. A new session id means that an id someone
// else may have planted before login is worthless.
function logIn(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.userId = user.id;
      req.session.save((err) => (err ? reject(err) : resolve()));
    });
  });
}

// Says which of the email and username already belong to someone
async function findTaken({ email, username }) {
  const [emailTaken, usernameTaken] = await Promise.all([
    User.exists({ email }),
    User.exists({ username }),
  ]);
  const messages = [];
  if (emailTaken) messages.push("That email is already registered");
  if (usernameTaken) messages.push("That username is already taken");
  return messages;
}

// GET /register
function registerForm(req, res) {
  res.render("auth/register", { username: "", email: "", errors: [] });
}

// POST /register
async function register(req, res) {
  const body = req.body || {};
  const username = toText(body.username);
  const email = toText(body.email);
  const user = new User({ username, email, password: toPassword(body.password) });

  const showErrors = (status, errors) =>
    res.status(status).render("auth/register", { username, email, errors });

  const error = await findErrors(user);
  if (error) return showErrors(400, getValidationMessages(error));

  const taken = await findTaken(user);
  if (taken.length > 0) return showErrors(409, taken);

  try {
    await user.save();
  } catch (err) {
    // Someone else took the name in the last moment: the unique index caught it
    if (err.code === DUPLICATE_KEY) return showErrors(409, await findTaken(user));
    throw err;
  }

  const { returnTo } = req.session; // read before logIn replaces the session
  await logIn(req, user);
  res.redirect(303, returnTo || "/listings?status=registered");
}

// GET /login
function loginForm(req, res) {
  const { status } = req.query;
  res.render("auth/login", {
    email: getPendingGoogle(req.session)?.email || "", // about to connect Google to this account
    errors: [],
    statusMessage: STATUS_MESSAGES.get(status),
    flashType: GOOGLE_PROBLEMS.includes(status) ? "error" : "notice",
  });
}

// POST /login
async function login(req, res) {
  const body = req.body || {};
  const email = toText(body.email);
  const user = await User.findByCredentials(email, toPassword(body.password));
  if (!user) {
    // The same message either way, so it doesn't reveal which emails are registered
    return res.status(401).render("auth/login", {
      email,
      errors: ["Incorrect email or password"],
      statusMessage: null,
      flashType: "notice",
    });
  }

  const { returnTo } = req.session; // read before logIn replaces the session
  const isLinked = await linkGoogle(user, getPendingGoogle(req.session));
  await logIn(req, user);
  res.redirect(303, returnTo || `/listings?status=${isLinked ? "google-linked" : "logged-in"}`);
}

// POST /logout
function logout(req, res, next) {
  req.session.destroy((err) => {
    res.clearCookie(SESSION_COOKIE, cookieOptions);
    res.locals.currentUser = null; // the session is gone, even if an error page is shown
    if (err) return next(err);
    res.redirect(303, "/listings?status=logged-out");
  });
}

module.exports = { logIn, registerForm, register, loginForm, login, logout };
