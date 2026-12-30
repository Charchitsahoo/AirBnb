// True for the API, for messages from Razorpay, and for requests made by our scripts, which ask
// for JSON. Pages and forms ask for HTML.
module.exports = (req) =>
  /^\/(api|webhooks)(\/|\?|$)/.test(req.originalUrl) || req.accepts(["html", "json"]) === "json";
