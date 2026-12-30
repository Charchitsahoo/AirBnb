// Shows a shimmer while photos load, and a stand-in for photos that can't be loaded
const NO_PHOTO = "/images/no-photo.svg";
const NO_AVATAR = "/images/default-profile.svg";

function finish(img) {
  img.closest(".photo")?.classList.remove("is-loading");
}

function useFallback(img) {
  const fallback = img.classList.contains("avatar") ? NO_AVATAR : NO_PHOTO;
  finish(img);
  if (img.getAttribute("src") === fallback) return; // never retry the stand-in itself
  img.removeAttribute("srcset");
  img.src = fallback;
}

// Give it a part of the page to only look there
export function setUpImages(area = document) {
  for (const img of area.querySelectorAll("img")) {
    img.addEventListener("load", () => finish(img));
    img.addEventListener("error", () => useFallback(img));

    if (!img.complete) {
      img.closest(".photo")?.classList.add("is-loading");
    } else if (img.naturalWidth === 0 && img.getAttribute("src")) {
      useFallback(img); // it failed before this script ran
    }
  }
}
