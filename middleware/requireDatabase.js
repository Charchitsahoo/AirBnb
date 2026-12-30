const mongoose = require("mongoose");
const AppError = require("../utils/AppError");

const CONNECTED = 1;

// Answers straight away when the database is down, instead of leaving the visitor waiting
function requireDatabase(req, res, next) {
  if (mongoose.connection.readyState !== CONNECTED) {
    throw new AppError(503, "The database is unavailable. Please try again shortly.");
  }
  next();
}

module.exports = requireDatabase;
