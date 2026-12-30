// A listing's photos on the full screen, with next and previous
export function setUpPhotoViewer() {
  const dialog = document.getElementById("photo-dialog");
  if (!dialog) return;

  const photos = [...document.querySelectorAll("[data-view-photo]")];
  const image = dialog.querySelector("[data-viewer-image]");
  const counter = dialog.querySelector("[data-viewer-counter]");
  let current = 0;

  function show(index) {
    current = (index + photos.length) % photos.length; // after the last comes the first
    image.src = photos[current].dataset.viewPhoto;
    image.alt = `${dialog.dataset.title}, photo ${current + 1} of ${photos.length}`;
    counter.textContent = `${current + 1} / ${photos.length}`;
  }

  function open(index) {
    show(index);
    dialog.showModal();
  }

  photos.forEach((button, index) => button.addEventListener("click", () => open(index)));
  document.querySelector("[data-view-all]")?.addEventListener("click", () => open(0));
  dialog.querySelector("[data-previous]")?.addEventListener("click", () => show(current - 1));
  dialog.querySelector("[data-next]")?.addEventListener("click", () => show(current + 1));
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") show(current - 1);
    if (event.key === "ArrowRight") show(current + 1);
  });
}
