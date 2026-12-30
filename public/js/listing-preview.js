// Create and edit listing: shows how the card will look while the form is filled in
export function setUpListingPreview() {
  const form = document.querySelector("[data-listing-form]");
  const preview = document.querySelector("[data-listing-preview]");
  if (!form || !preview) return;

  const { title, location, country, price, category } = form.elements;
  const show = (name, text) => {
    preview.querySelector(`[data-preview="${name}"]`).textContent = text;
  };

  const update = () => {
    show("title", title.value.trim() || "Your title");
    show("place", [location.value.trim(), country.value].filter(Boolean).join(", ") || "Location");
    show("category", category.selectedOptions[0].textContent.trim());
    show("price", `₹${Number(price.value || 0).toLocaleString("en-IN")}`);
  };
  form.addEventListener("input", update);
  update();
}
