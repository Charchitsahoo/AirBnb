// Connects the photo picker to the "create" and "edit" pages
import { startLoading, stopLoading } from "./forms.js";
import { setUpImages } from "./images.js";
import { createPicker, findProblem } from "./photo-picker.js";
import { send } from "./photo-upload.js";

function showMessage(element, text) {
  element.querySelector("span").textContent = text;
  element.hidden = !text;
}

// Create page: saves the listing first, then uploads its photos
function setUpCreateForm(form, picker) {
  const button = form.querySelector(".btn-primary");
  const formError = form.querySelector("[data-form-error]");
  let isSending = false;

  form.addEventListener("submit", async (event) => {
    if (isSending) return event.preventDefault();
    if (picker.count === 0) return; // nothing to upload, so the form is sent the normal way
    event.preventDefault();
    isSending = true;
    startLoading(button, "Creating…");
    showMessage(formError, "");

    try {
      const listing = await send("POST", form.action, new URLSearchParams(new FormData(form)));
      // From here on the listing exists, so always leave this page: sending the form
      // again would create it twice. "replace" also keeps the Back button from returning.
      const address = `/listings/${listing.id}`;
      startLoading(button, "Uploading photos…");
      await picker.upload(`${address}/images`).then(
        () => location.replace(`${address}?status=created`),
        () => location.replace(`${address}/edit?status=photos-failed`)
      );
    } catch (err) {
      showMessage(formError, err.message);
      formError.scrollIntoView({ block: "center" });
      stopLoading(button);
      isSending = false;
    }
  });
}

// Edit page: photos are added, replaced and deleted straight away
function setUpManager(manager, picker, form) {
  const address = manager.dataset.photoManager; // /listings/<id>/images
  const editPage = address.replace(/images$/, "edit");
  const uploadButton = manager.querySelector("[data-upload-button]");
  const done = manager.querySelector("[data-photo-done]");
  const problem = manager.querySelector("[data-photo-problem]");

  // Takes the new gallery from a fresh copy of the edit page, so that anything
  // typed into the form below stays as it is
  async function refreshGallery() {
    const page = await fetch(editPage).then((response) => response.text());
    const fresh = new DOMParser()
      .parseFromString(page, "text/html")
      .querySelector("[data-photo-gallery]");
    if (!fresh) return location.assign(editPage); // logged out in the meantime
    manager.querySelector("[data-photo-gallery]").replaceWith(document.adoptNode(fresh));
    setUpImages(fresh);
    picker.setRoom(Number(fresh.dataset.room));
  }

  // Runs one change at a time and shows how it went
  async function change(element, action) {
    if (manager.dataset.busy) return;
    manager.dataset.busy = "true";
    element?.classList.add("is-busy");
    showMessage(done, "");
    showMessage(problem, "");
    try {
      const { message } = await action();
      await refreshGallery();
      showMessage(done, message);
    } catch (err) {
      showMessage(problem, err.message);
    } finally {
      element?.classList.remove("is-busy");
      delete manager.dataset.busy;
    }
  }

  async function uploadChosen() {
    startLoading(uploadButton, "Uploading…");
    showMessage(done, "");
    showMessage(problem, "");
    try {
      await picker.upload(address);
      await refreshGallery();
      showMessage(done, "Your photos were added.");
      return true;
    } catch {
      return false; // the picker shows what went wrong
    } finally {
      stopLoading(uploadButton);
    }
  }

  picker.setRoom(Number(manager.querySelector("[data-photo-gallery]").dataset.room));
  uploadButton.addEventListener("click", uploadChosen);
  manager.addEventListener("photos-changed", () => {
    uploadButton.hidden = picker.count === 0;
    uploadButton.querySelector("[data-label]").textContent =
      `Upload ${picker.count} ${picker.count === 1 ? "photo" : "photos"}`;
  });

  // Replace: a file input on each photo
  manager.addEventListener("change", (event) => {
    const input = event.target.closest("[data-replace]");
    if (!input?.files.length) return;
    const [file] = input.files;
    const issue = findProblem(file, picker.rules);
    input.value = "";
    showMessage(done, "");
    if (issue) return showMessage(problem, issue);
    const body = new FormData();
    body.append("image", file);
    change(input.closest("li"), () => send("PUT", input.dataset.replace, body));
  });

  // Delete: a normal form that works on its own, sent in the background instead
  manager.addEventListener("submit", (event) => {
    const { action } = event.target;
    event.preventDefault();
    change(event.target.closest("li"), () => send("DELETE", action.split("?")[0]));
  });

  // "Save changes" also uploads photos that were chosen but not uploaded yet
  form.addEventListener("submit", async (event) => {
    if (picker.count === 0) return;
    event.preventDefault();
    const saveButton = form.querySelector(".btn-primary");
    if (saveButton.disabled) return;
    startLoading(saveButton, "Uploading photos…");
    const isUploaded = await uploadChosen();
    stopLoading(saveButton);
    if (isUploaded) form.requestSubmit(saveButton);
    else manager.scrollIntoView();
  });
}

export function setUpPhotoForms() {
  const form = document.querySelector("[data-listing-form]");
  const box = document.querySelector("[data-photo-picker]");
  if (!form || !box) return;

  const manager = document.querySelector("[data-photo-manager]");
  const picker = createPicker(box);
  if (manager) setUpManager(manager, picker, form);
  else setUpCreateForm(form, picker);
}
