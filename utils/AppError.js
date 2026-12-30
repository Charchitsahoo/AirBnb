// An error with an HTTP status code and a message that is safe to show to visitors
class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "AppError";
    this.status = status;
  }
}

module.exports = AppError;
