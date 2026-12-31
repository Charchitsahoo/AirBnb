const AppError = require("../utils/AppError");
const getValidationMessages = require("../utils/validationMessages");
const wantsJson = require("../utils/wantsJson");

function notFound(req, res, next) {
  next(new AppError(404, "Page not found"));
}

// Works out the status code and message to show for an error
function describeError(err) {
  if (err.name === "ValidationError") {
    return { status: 400, message: "Please fix the following:", details: getValidationMessages(err) };
  }
  if (err.name === "CastError") {
    return { status: 400, message: "The ID in the address is not valid" };
  }
  if (err.code === 11000) {
    const fields = Object.keys(err.keyValue || {}).join(", ");
    return { status: 409, message: `Already in use: ${fields}` };
  }
  // AppError, plus Express's own 4xx errors such as malformed JSON
  if (err instanceof AppError || (err.status >= 400 && err.status < 500)) {
    return { status: err.status, message: err.message };
  }
  return { status: 500, message: "Something went wrong. Please try again later." };
}

// Express recognises an error handler by its four parameters
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }
  const { status, message, details = [] } = describeError(err);
  if (status >= 500) {
    console.error(err); // the full error goes to the log, never to the visitor
  }
  if (wantsJson(req)) {
    return res.status(status).json({ error: message, details });
  }
  // Opening a page again is safe. Sending a form again might book or pay twice.
  const isPageRequest = req.method === "GET";
  res.status(status).render("error", { status, message, details, isPageRequest });
}

module.exports = { notFound, errorHandler };
