// The only file that talks to Cloudinary. An image is { url, filename }, and the filename
// is Cloudinary's "public ID", which is needed to delete it.
const { cloudinary } = require("../config/cloudinary");
const AppError = require("./AppError");

const UPLOAD_OPTIONS = {
  folder: "wanderlust/listings",
  resource_type: "image",
  allowed_formats: ["jpg", "png", "webp"], // Cloudinary checks the type once more
  transformation: { width: 2400, height: 2400, crop: "limit" }, // huge photos would waste free storage
  timeout: 60000,
};

// Cloudinary's errors come in two shapes. Only the message is logged, because the
// whole error can include details of the request.
function logProblem(action, err) {
  const { message } = err?.error || err || {};
  console.error(`Cloudinary could not ${action}: ${message || "unknown error"}`);
}

function uploadImage(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(UPLOAD_OPTIONS, (err, result) => {
      if (err) return reject(err);
      resolve({ url: result.secure_url, filename: result.public_id });
    });
    stream.end(buffer);
  });
}

async function deleteImage({ filename }) {
  try {
    const { result } = await cloudinary.uploader.destroy(filename, { invalidate: true });
    // "not found" is fine too: the image is gone, which is what we wanted
    if (result !== "ok" && result !== "not found") throw new Error(result);
  } catch (err) {
    logProblem(`delete ${filename}`, err);
    throw new AppError(502, "The photo could not be deleted. Please try again in a moment.");
  }
}

// For cleaning up. A failure is written to the log, but doesn't stop anything.
async function tryToDeleteImages(images) {
  await Promise.allSettled(images.map(deleteImage));
}

// Uploads all of the files or none: if one fails, the others are deleted again
async function uploadImages(files) {
  const results = await Promise.allSettled(files.map((file) => uploadImage(file.buffer)));
  const failed = results.find(({ status }) => status === "rejected");
  const uploaded = results.filter(({ status }) => status === "fulfilled").map(({ value }) => value);
  if (!failed) return uploaded;

  logProblem("upload a photo", failed.reason);
  await tryToDeleteImages(uploaded);
  if (failed.reason?.http_code === 400) {
    throw new AppError(400, "One of the photos is damaged or can't be read, so none were saved.");
  }
  throw new AppError(502, "The photos could not be uploaded, so none were saved. Please try again.");
}

module.exports = { uploadImages, deleteImage, tryToDeleteImages };
