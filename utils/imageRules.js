// What may be uploaded. The pages use the same limits, but only the server's checks count.
const MAX_IMAGES = 8; // for one listing
const MAX_IMAGE_MB = 5;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Every image file starts with bytes that show its real type. A file's name and the type
// the browser claims are easy to fake, so this looks at the contents instead.
function isRealImage(buffer) {
  const startsWith = (bytes) => buffer.subarray(0, bytes.length).equals(Buffer.from(bytes));
  const isJpeg = startsWith([0xff, 0xd8, 0xff]);
  const isPng = startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const isWebp =
    buffer.toString("latin1", 0, 4) === "RIFF" && buffer.toString("latin1", 8, 12) === "WEBP";
  return isJpeg || isPng || isWebp;
}

module.exports = { MAX_IMAGES, MAX_IMAGE_MB, IMAGE_TYPES, isRealImage };
