// Turns a Mongoose validation error into a list of messages to show
function getValidationMessages(err) {
  return Object.values(err.errors).map((e) => e.message);
}

module.exports = getValidationMessages;
