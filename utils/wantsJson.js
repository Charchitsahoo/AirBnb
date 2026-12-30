// True for the API, and for requests made by our scripts, which ask for JSON.
// Pages and forms ask for HTML.
module.exports = (req) =>
  /^\/api(\/|\?|$)/.test(req.originalUrl) || req.accepts(["html", "json"]) === "json";
