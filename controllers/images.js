// The photos of a listing. isOwner has already loaded req.listing and checked who owns it.
const Listing = require("../models/listing");
const AppError = require("../utils/AppError");
const { MAX_IMAGES } = require("../utils/imageRules");
const { uploadImages, deleteImage, tryToDeleteImages } = require("../utils/imageStorage");
const STATUS_MESSAGES = require("../utils/statusMessages");
const wantsJson = require("../utils/wantsJson");

// Only looks inside this listing, so an image of another listing is never found
function findImage(listing, imageId) {
  const image = listing.images.id(imageId);
  if (!image) throw new AppError(404, "Photo not found");
  return image;
}

// Saves a change to MongoDB. If that doesn't work, the photos that were just uploaded
// are deleted again, so that nothing is left behind in Cloudinary.
async function saveOrDelete(uploaded, save) {
  let isSaved = false;
  try {
    const { modifiedCount } = await save();
    isSaved = modifiedCount === 1;
  } finally {
    if (!isSaved) await tryToDeleteImages(uploaded);
  }
  if (!isSaved) {
    throw new AppError(409, "This listing was changed at the same time. Refresh the page and try again.");
  }
}

function finish(req, res, status) {
  if (wantsJson(req)) return res.json({ message: STATUS_MESSAGES.get(status) });
  res.redirect(303, `/listings/${req.listing.id}/edit?status=${status}`);
}

// POST /listings/:id/images
async function add(req, res) {
  const { listing, files } = req;
  const free = MAX_IMAGES - listing.images.length;
  if (files.length > free) {
    throw new AppError(400, `A listing can have up to ${MAX_IMAGES} photos. This one has room for ${free} more.`);
  }

  const uploaded = await uploadImages(files);
  // The filter checks the limit once more, in case two uploads finish at the same time
  await saveOrDelete(uploaded, () =>
    Listing.updateOne(
      { _id: listing._id, [`images.${MAX_IMAGES - uploaded.length}`]: { $exists: false } },
      { $push: { images: { $each: uploaded } } }
    )
  );
  finish(req, res, "photos-added");
}

// PUT /listings/:id/images/:imageId
async function replace(req, res) {
  const { listing, files } = req;
  const old = findImage(listing, req.params.imageId);

  const [image] = await uploadImages(files);
  await saveOrDelete([image], () =>
    Listing.updateOne(
      { _id: listing._id, images: { $elemMatch: { _id: old._id, filename: old.filename } } },
      { $set: { "images.$.url": image.url, "images.$.filename": image.filename } }
    )
  );
  await tryToDeleteImages([old]);
  finish(req, res, "photo-replaced");
}

// DELETE /listings/:id/images/:imageId
async function remove(req, res) {
  const { listing } = req;
  const image = findImage(listing, req.params.imageId);

  // Cloudinary first: if it fails, the photo stays on the listing and can be deleted later
  await deleteImage(image);
  await Listing.updateOne(
    { _id: listing._id },
    { $pull: { images: { _id: image._id, filename: image.filename } } }
  );
  finish(req, res, "photo-deleted");
}

module.exports = { add, replace, remove };
