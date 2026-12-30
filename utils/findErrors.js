// Checks a document before it is saved. Returns the validation error, or null if all is well.
async function findErrors(doc) {
  try {
    await doc.validate();
    return null;
  } catch (err) {
    if (err.name === "ValidationError") return err;
    throw err;
  }
}

module.exports = findErrors;
