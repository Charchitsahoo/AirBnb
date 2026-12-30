// Connects to Google for "Continue with Google". The secret stays on the server.
const passport = require("passport");
const { Strategy: GoogleStrategy } = require("passport-google-oauth20");
const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL } = require("./env");

// Without all three settings the site still works, and the Google button isn't shown
const isGoogleReady = Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET && GOOGLE_CALLBACK_URL);

if (isGoogleReady) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: GOOGLE_CLIENT_ID,
        clientSecret: GOOGLE_CLIENT_SECRET,
        callbackURL: GOOGLE_CALLBACK_URL,
        scope: ["openid", "email", "profile"],
        state: true, // a secret kept in the session, so nobody can finish a login they didn't start
      },
      // Only passes on who Google says it is. utils/googleAccounts.js finds the account.
      (accessToken, refreshToken, profile, done) => done(null, profile)
    )
  );
}

module.exports = { passport, isGoogleReady };
