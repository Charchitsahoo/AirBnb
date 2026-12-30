// Builds the Express app. server.js starts it.
require("./config/env"); // first, because Express reads NODE_ENV when it loads
const path = require("path");
const express = require("express");
const methodOverride = require("method-override");
const listingRoutes = require("./routes/listings");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();

app.set("view engine", "ejs"); // EJS is the template engine
app.set("views", path.join(__dirname, "views")); // all EJS files are in the views folder

app.use(express.static(path.join(__dirname, "public"))); // CSS, images and other static files
app.use(express.urlencoded({ extended: true })); // form data sent by HTML forms
app.use(express.json()); // JSON request bodies
app.use(methodOverride("_method")); // lets HTML forms send PUT and DELETE with ?_method=PUT

app.get("/", (req, res) => {
  res.send("Hi, I am the root");
});

app.use("/listings", listingRoutes);

// Must stay last: anything not matched above is a 404, and every error ends up in errorHandler
app.use(notFound);
app.use(errorHandler);

module.exports = app;
