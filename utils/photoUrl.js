// Asks the photo's website for a smaller or larger copy, so that pages load quickly.
// Works for Unsplash, which the sample listings use. Other addresses are left as they are.
function photoUrl(url, width) {
  if (!/^https:\/\/(images|plus)\.unsplash\.com\//.test(url)) return url;
  const resized = new URL(url);
  resized.searchParams.set("w", width);
  resized.searchParams.set("q", 70);
  return resized.href;
}

// The same photo in several widths. The browser picks the best one for the screen.
function photoSizes(url, widths) {
  return widths
    .map((width) => [photoUrl(url, width), width])
    .filter(([resized]) => resized !== url)
    .map(([resized, width]) => `${resized} ${width}w`)
    .join(", ");
}

module.exports = { photoUrl, photoSizes };
