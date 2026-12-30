// Form fields and search terms should be plain text. Anything else a request sends,
// such as an array or object, is treated as blank so it never reaches the database.
function toText(value) {
  const isPlain = typeof value === "string" || typeof value === "number";
  return isPlain ? String(value).trim() : "";
}

module.exports = toText;
