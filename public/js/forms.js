// Small helpers for forms

// Turns a button into a spinner with other words, and back again
export function startLoading(button, text) {
  const label = button.querySelector("[data-label]");
  button.disabled = true;
  button.classList.add("is-loading");
  if (label && text) {
    button.dataset.idle ??= label.textContent;
    label.textContent = text;
  }
}

export function stopLoading(button) {
  button.disabled = false;
  button.classList.remove("is-loading");
  if (button.dataset.idle) button.querySelector("[data-label]").textContent = button.dataset.idle;
  delete button.dataset.idle;
}

// Without internet, the browser would leave the page and lose what was typed
function showIfOffline() {
  document.querySelector("[data-offline-message]").hidden = navigator.onLine;
}

// Shows that a form is being sent, and stops it from being sent twice
function showLoading(event) {
  const form = event.target;
  if (event.defaultPrevented || form.method !== "post") return;
  showIfOffline();
  if (!navigator.onLine || form.dataset.sending) return event.preventDefault();

  form.dataset.sending = "true";
  const button = event.submitter || form.querySelector("button:not([type=button])");
  if (button?.classList.contains("btn")) startLoading(button, button.dataset.loading);
}

// The Back button can bring a page back exactly as it was left, so make its forms usable again
export function resetForms() {
  for (const form of document.querySelectorAll("form[data-sending]")) delete form.dataset.sending;
  document.querySelectorAll(".btn.is-loading").forEach(stopLoading);
  for (const field of document.querySelectorAll("[data-left-out]")) {
    field.disabled = false;
    delete field.dataset.leftOut;
  }
}

// Leaves empty search fields out of the address
function leaveOutEmptyFields(event) {
  if (event.target.method !== "get") return;
  for (const field of event.target.elements) {
    if (field.name && !field.value) {
      field.disabled = true;
      field.dataset.leftOut = "true";
    }
  }
}

function setUpPasswordButton(button) {
  const input = document.getElementById(button.getAttribute("aria-controls"));
  const icon = button.querySelector("use");
  button.hidden = false;
  button.addEventListener("click", () => {
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    button.setAttribute("aria-label", show ? "Hide password" : "Show password");
    icon.setAttribute("href", `/images/icons.svg#${show ? "eye-off" : "eye"}`);
  });
}

// Shows how many characters are left, such as "120 / 500"
function setUpCounter(counter) {
  const field = document.getElementById(counter.dataset.counter);
  const update = () => {
    counter.textContent = `${field.value.length} / ${field.maxLength}`;
  };
  field.addEventListener("input", update);
  update();
}

// Shows the picture at the address typed into a field
function setUpImagePreview(img) {
  const field = document.getElementById(img.dataset.previewOf);
  const original = img.getAttribute("src");
  field.addEventListener("change", () => {
    img.src = field.value && field.checkValidity() ? field.value : img.dataset.blank || original;
  });
}

// Success messages can be closed, and don't come back when the page is refreshed
function setUpFlash(flash) {
  flash.querySelector("button").addEventListener("click", () => flash.remove());
  const url = new URL(location.href);
  if (!url.searchParams.has("status")) return;
  url.searchParams.delete("status");
  history.replaceState(history.state, "", url);
}

// On an error page, this returns to the form with everything that was typed
function setUpBackButton(button) {
  button.hidden = history.length < 2;
  button.addEventListener("click", () => history.back());
}

// A field with a mistake can't be shown while it is inside a closed <details>
function openAroundField(event) {
  const details = event.target.closest("details");
  if (details) details.open = true;
}

// Listens to every form, also those of pages that are loaded later
export function setUpForms() {
  document.addEventListener("invalid", openAroundField, { capture: true });
  document.addEventListener("submit", showLoading);
  document.addEventListener("submit", leaveOutEmptyFields);
  window.addEventListener("pageshow", resetForms);
  window.addEventListener("online", showIfOffline);
}

export function setUpFields() {
  document.querySelectorAll("[data-toggle-password]").forEach(setUpPasswordButton);
  document.querySelectorAll("[data-counter]").forEach(setUpCounter);
  document.querySelectorAll("[data-preview-of]").forEach(setUpImagePreview);
  document.querySelectorAll("[data-flash]").forEach(setUpFlash);
  document.querySelectorAll("[data-go-back]").forEach(setUpBackButton);
  for (const select of document.querySelectorAll("[data-submit-on-change]")) {
    select.addEventListener("change", () => select.form.requestSubmit());
  }
}
