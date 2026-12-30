const session = require("express-session");
const { MongoStore } = require("connect-mongo");
const mongoose = require("mongoose");
const { NODE_ENV, SESSION_SECRET } = require("./env");

const ONE_DAY = 24 * 60 * 60; // in seconds

const SESSION_COOKIE = "wanderlust.sid";
const cookieOptions = {
  httpOnly: true, // JavaScript in the page can't read it
  sameSite: "lax", // not sent with forms submitted from other sites
  secure: NODE_ENV === "production", // only sent over HTTPS
};

// Sessions are stored in MongoDB, using the connection that Mongoose opens
const clientPromise = new Promise((resolve) => {
  mongoose.connection.once("connected", () => resolve(mongoose.connection.getClient()));
});

const sessionMiddleware = session({
  name: SESSION_COOKIE,
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false, // visitors who never log in or open a form get no session
  cookie: { ...cookieOptions, maxAge: 7 * ONE_DAY * 1000 },
  store: MongoStore.create({
    clientPromise,
    touchAfter: ONE_DAY, // write unchanged sessions once a day, not on every request
  }),
});

module.exports = { sessionMiddleware, SESSION_COOKIE, cookieOptions };
