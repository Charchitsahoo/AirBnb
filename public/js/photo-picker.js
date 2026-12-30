// Choosing photos: checks them, shows previews, and uploads them when asked to.
// The server checks everything again. These checks only save people from waiting.
import { send } from "./photo-upload.js";

// Returns what is wrong with a file, or nothing if it is fine
export function findProblem(file, { types, maxMb }) {
  if (!types.split(",").includes(file.type)) return `${file.name} isn't a JPEG, PNG or WebP photo.`;
  if (file.size > maxMb * 1024 * 1024) return `${file.name} is larger than ${maxMb} MB.`;
}

export function createPicker(box) {
  const input = box.querySelector("[data-photo-input]");
  const dropzone = box.querySelector("[data-dropzone]");
  const error = box.querySelector("[data-photo-error]");
  const previews = box.querySelector("[data-previews]");
  const progress = box.querySelector("[data-progress]");
  const rules = { types: input.accept, maxMb: Number(box.dataset.maxMb) };
  let room = Number(box.dataset.room); // how many more photos the listing can have
  let photos = []; // { file, preview }

  function showError(message) {
    error.querySelector("span").textContent = message;
    error.hidden = !message;
  }

  function changed() {
    previews.replaceChildren(...photos.map(createPreview));
    dropzone.hidden = photos.length >= room;
    box.dispatchEvent(new CustomEvent("photos-changed", { bubbles: true }));
  }

  function createPreview(photo, index) {
    const item = document.createElement("li");
    const img = document.createElement("img");
    const button = document.createElement("button");
    item.className = "photo";
    img.src = photo.preview;
    img.alt = photo.file.name;
    button.type = "button";
    button.className = "photo-remove";
    button.setAttribute("aria-label", `Remove ${photo.file.name}`);
    button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="/images/icons.svg#close"></use></svg>';
    button.addEventListener("click", () => {
      URL.revokeObjectURL(photo.preview);
      photos.splice(index, 1);
      showError("");
      changed();
      input.focus();
    });
    item.append(img, button);
    return item;
  }

  function add(files) {
    const problems = [];
    for (const file of files) {
      const isChosen = photos.some(
        (photo) => photo.file.name === file.name && photo.file.size === file.size
      );
      if (isChosen) continue;
      const problem = findProblem(file, rules);
      if (problem) {
        problems.push(problem);
      } else if (photos.length >= room) {
        problems.push(`There is only room for ${room} more ${room === 1 ? "photo" : "photos"}.`);
        break;
      } else {
        photos.push({ file, preview: URL.createObjectURL(file) });
      }
    }
    showError(problems.join(" "));
    changed();
  }

  function setBusy(isBusy) {
    box.classList.toggle("is-busy", isBusy);
    dropzone.inert = isBusy; // the photos can't be changed while they are being sent
    previews.inert = isBusy;
    progress.hidden = !isBusy;
  }

  async function upload(url) {
    const bar = progress.querySelector("progress");
    const label = progress.querySelector("span");
    const body = new FormData();
    for (const { file } of photos) body.append("images", file);

    showError("");
    setBusy(true);
    try {
      await send("POST", url, body, (part) => {
        bar.value = part * 100;
        label.textContent = part < 1 ? `Uploading ${Math.round(part * 100)}%` : "Saving your photos…";
      });
      photos.forEach(({ preview }) => URL.revokeObjectURL(preview));
      photos = [];
      changed();
    } catch (err) {
      showError(err.message);
      throw err;
    } finally {
      setBusy(false);
      bar.value = 0;
      label.textContent = "";
    }
  }

  input.addEventListener("change", () => {
    add(input.files);
    input.value = ""; // so that the same file can be chosen again after removing it
  });
  for (const type of ["dragenter", "dragover"]) {
    dropzone.addEventListener(type, (event) => {
      event.preventDefault();
      dropzone.classList.add("is-over");
    });
  }
  for (const type of ["dragleave", "drop"]) {
    dropzone.addEventListener(type, () => dropzone.classList.remove("is-over"));
  }
  dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    add(event.dataTransfer.files);
  });

  box.hidden = false; // hidden without JavaScript, because uploading needs it
  return {
    rules,
    upload,
    get count() {
      return photos.length;
    },
    setRoom(number) {
      room = number;
      changed();
    },
  };
}
