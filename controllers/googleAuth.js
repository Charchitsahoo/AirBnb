// "Continue with Google". Sessions work exactly as they do after a login with a password.
const { passport } = require("../config/google");
const { readGoogleProfile, findOrCreateUser, rememberGoogle } = require("../utils/googleAccounts");
const { logIn } = require("./auth");

const backToLogin = (res, status) => res.redirect(303, `/login?status=${status}`);

// GET /auth/google: sends the visitor to Google
const start = passport.authenticate("google", { session: false, prompt: "select_account" });

// Checks the state, then asks Google who this is. Null if the state is wrong.
function askGoogle(req, res) {
  return new Promise((resolve, reject) => {
    const done = (err, profile) => (err ? reject(err) : resolve(profile || null));
    passport.authenticate("google", { session: false }, done)(req, res, reject);
  });
}

// GET /auth/google/callback: Google sends the visitor back here
async function callback(req, res) {
  if (req.query.error === "access_denied") return backToLogin(res, "google-cancelled");
  if (!req.query.code) return backToLogin(res, "google-failed");

  let profile;
  try {
    profile = await askGoogle(req, res);
  } catch (err) {
    // For the log only. The visitor gets a general message.
    console.error("Google sign-in failed:", JSON.stringify([err.name, err.code, err.message]));
  }
  const google = profile && readGoogleProfile(profile);
  if (!google?.googleId) return backToLogin(res, "google-failed");
  if (!google.email) return backToLogin(res, "google-unverified");

  const { user, isNew, emailOwner } = await findOrCreateUser(google);
  if (emailOwner) {
    if (emailOwner.googleId) return backToLogin(res, "google-other");
    rememberGoogle(req.session, google);
    return backToLogin(res, "google-link");
  }

  const { returnTo } = req.session; // read before logIn replaces the session
  await logIn(req, user);
  res.redirect(303, returnTo || `/listings?status=${isNew ? "registered" : "logged-in"}`);
}

module.exports = { start, callback };
