const toText = require("./toText");

// Reads a page number from an address. Anything that isn't one means the first page.
function parsePage(value) {
  const text = toText(value);
  return /^[1-9]\d*$/.test(text) ? Number(text) : 1;
}

module.exports = parsePage;
