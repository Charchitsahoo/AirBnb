// Connects to Cloudinary, which stores the uploaded photos. The keys stay on the server.
const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = require("./env");
const { v2: cloudinary } = require("cloudinary");

// Without all three keys the site still works, but photos can only be added by web address
const isCloudinaryReady = Boolean(
  CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET
);

cloudinary.config({
  cloud_name: CLOUDINARY_CLOUD_NAME,
  api_key: CLOUDINARY_API_KEY,
  api_secret: CLOUDINARY_API_SECRET,
  secure: true, // https links
});

module.exports = { cloudinary, isCloudinaryReady };
