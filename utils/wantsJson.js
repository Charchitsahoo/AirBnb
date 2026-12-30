// True for requests made by our scripts, which ask for JSON. Pages and forms ask for HTML.
module.exports = (req) => req.accepts(["html", "json"]) === "json";
