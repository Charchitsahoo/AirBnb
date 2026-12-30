// Finds, creates and connects the accounts of people who continue with Google
const crypto = require("crypto");
const User = require("../models/user");
const { isWebUrl } = require("./profileRules");

const DUPLICATE_KEY = 11000;
const LINK_MINUTES = 10; // how long someone has to enter their password to connect Google

// Picks what we need from Google's answer. The email is blank unless Google has verified it.
function readGoogleProfile(profile) {
  const [email] = profile.emails || [];
  const isVerified = email?.verified === true || email?.verified === "true";
  return {
    googleId: String(profile.id || ""),
    email: isVerified ? email.value.trim().toLowerCase() : "",
    name: (profile.displayName || "").trim(),
    // Google sends a small picture. Its address says how large it should be.
    picture: (profile.photos?.[0]?.value || "").replace(/=s\d+-c$/, "=s240-c"),
  };
}

// Turns "José Álvarez" into "jose-alvarez", with a number behind it if that is taken
async function pickUsername(name) {
  const plain = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  const base = plain.replace(/[^a-z0-9]+/g, "-").slice(0, 20).replace(/^-+|-+$/g, "");
  const username = base.length >= 3 ? base : "guest";
  const isTaken = await User.exists({ username });
  return isTaken ? `${username}-${crypto.randomInt(1000, 1000000)}` : username;
}

// Returns { user, isNew }. If the email belongs to an account that isn't connected to this
// Google login, it returns { emailOwner } instead.
async function findOrCreateUser(google) {
  const { googleId, email, name, picture } = google;
  const user = await User.findOne({ googleId });
  if (user) return { user, isNew: false };

  const emailOwner = await User.findOne({ email }).select("+googleId");
  if (emailOwner?.googleId === googleId) return { user: emailOwner, isNew: false }; // made just now
  if (emailOwner) return { emailOwner };

  try {
    const newUser = await User.create({
      googleId,
      email,
      username: await pickUsername(name),
      fullName: name.slice(0, 100),
      profileImage: isWebUrl(picture) ? picture : "",
    });
    return { user: newUser, isNew: true };
  } catch (err) {
    if (err.code !== DUPLICATE_KEY) throw err;
    return findOrCreateUser(google); // made a moment ago, for example by a double click
  }
}

// ---------- Connecting Google to an account that already exists ----------
//
// We never checked who owns the email of an account made with a password. Somebody could
// have registered with the address of another person and be waiting for them. So Google is
// only connected after the password was entered once, which proves whose account it is.

function rememberGoogle(session, { googleId, email }) {
  session.pendingGoogle = { googleId, email, until: Date.now() + LINK_MINUTES * 60 * 1000 };
}

function getPendingGoogle(session) {
  const pending = session.pendingGoogle;
  return pending && pending.until > Date.now() ? pending : null;
}

// Call this after the password was right. Returns true if Google is connected now.
async function linkGoogle(user, pending) {
  if (!pending || pending.email !== user.email) return false;
  try {
    // Changes nothing else, and never replaces another Google login
    const result = await User.updateOne(
      { _id: user._id, googleId: { $exists: false } },
      { googleId: pending.googleId }
    );
    return result.modifiedCount === 1;
  } catch (err) {
    if (err.code !== DUPLICATE_KEY) throw err;
    return false; // this Google login already belongs to another account
  }
}

module.exports = { readGoogleProfile, findOrCreateUser, rememberGoogle, getPendingGoogle, linkGoogle };
