// Create and edit listing: shows how the card will look while the form is filled in
export function setUpListingPreview() {
  const form = document.querySelector("[data-listing-form]");
  const preview = document.querySelector("[data-listing-preview]");
  if (!form || !preview) return;

  const { title, location, country, price, category } = form.elements;
  const image = form.elements["image[url]"];
  const cover = preview.querySelector("img");
  const show = (name, text) => {
    preview.querySelector(`[data-preview="${name}"]`).textContent = text;
  };

  const updateText = () => {
    show("title", title.value.trim() || "Your title");
    show("place", [location.value.trim(), country.value].filter(Boolean).join(", ") || "Location");
    show("category", category.selectedOptions[0].textContent.trim());
    show("price", `₹${Number(price.value || 0).toLocaleString("en-IN")}`);
  };

  // Uploaded photos come first, then chosen ones, then the web address, like on the real card
  const updateCover = () => {
    const photo = document.querySelector("[data-photo-gallery] img, [data-previews] img");
    const address = image.checkValidity() ? image.value : "";
    const src = photo?.src || address || cover.dataset.blank;
    if (cover.src !== src) cover.src = src;
  };

  form.addEventListener("input", updateText);
  image.addEventListener("change", updateCover);
  document.addEventListener("photos-changed", updateCover);
  updateText();
}
