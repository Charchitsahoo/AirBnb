// Reads uploaded photos from a request and checks them, before anything is stored
const multer = require("multer");
const { isCloudinaryReady } = require("../config/cloudinary");
const AppError = require("../utils/AppError");
const { MAX_IMAGE_MB, IMAGE_TYPES, isRealImage } = require("../utils/imageRules");

const WRONG_TYPE = "Photos must be JPEG, PNG or WebP files.";

function requireImageStorage(req, res, next) {
  if (!isCloudinaryReady) {
    throw new AppError(503, "Photo uploads aren't set up on this website yet.");
  }
  next();
}

function describeUploadError(err, maxFiles) {
  if (err instanceof AppError) return err;
  if (err.code === "LIMIT_FILE_SIZE") {
    return new AppError(413, `Each photo can be up to ${MAX_IMAGE_MB} MB.`);
  }
  if (err.code === "LIMIT_FILE_COUNT") {
    return new AppError(400, `You can send up to ${maxFiles} ${maxFiles === 1 ? "photo" : "photos"} at a time.`);
  }
  return new AppError(400, "The photos could not be read. Please choose them again.");
}

// Puts the photos in req.files. They are only kept in memory, never on the server's disk.
function receiveImages(fieldName, maxFiles) {
  const readFiles = multer({
    storage: multer.memoryStorage(),
    limits: { files: maxFiles, fileSize: MAX_IMAGE_MB * 1024 * 1024, fields: 5, fieldSize: 1024 },
    fileFilter: (req, file, done) => {
      const isAllowed = IMAGE_TYPES.includes(file.mimetype);
      done(isAllowed ? null : new AppError(415, WRONG_TYPE), isAllowed);
    },
  }).array(fieldName);

  return (req, res, next) => {
    readFiles(req, res, (err) => {
      if (err) return next(describeUploadError(err, maxFiles));
      if (!req.files?.length) return next(new AppError(400, "Choose at least one photo."));
      if (!req.files.every((file) => isRealImage(file.buffer))) return next(new AppError(415, WRONG_TYPE));
      next();
    });
  };
}

module.exports = { requireImageStorage, receiveImages };
