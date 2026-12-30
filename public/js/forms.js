// Small helpers for forms

// Shows that a form is being sent, and stops it from being sent twice
function showLoading(event) {
  const form = event.target;
  if (event.defaultPrevented || form.method !== "post") return;
  if (form.dataset.sending) return event.preventDefault();

  form.dataset.sending = "true";
  const button = event.submitter || form.querySelector("button:not([type=button])");
  if (!button?.classList.contains("btn")) return;
  button.disabled = true;
  button.classList.add("is-loading");
  const label = button.querySelector("[data-label]");
  if (label && button.dataset.loading) {
    button.dataset.idle = label.textContent;
    label.textContent = button.dataset.loading;
  }
}

// The Back button can bring a page back exactly as it was left, so make its forms usable again
function resetLoading() {
  for (const form of document.querySelectorAll("form[data-sending]")) delete form.dataset.sending;
  for (const button of document.querySelectorAll(".btn.is-loading")) {
    button.disabled = false;
    button.classList.remove("is-loading");
    if (button.dataset.idle) button.querySelector("[data-label]").textContent = button.dataset.idle;
  }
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
  url.searchParams.delete("status");
  history.replaceState(history.state, "", url);
}

export function setUpForms() {
  document.addEventListener("submit", showLoading);
  document.addEventListener("submit", leaveOutEmptyFields);
  window.addEventListener("pageshow", resetLoading);

  document.querySelectorAll("[data-toggle-password]").forEach(setUpPasswordButton);
  document.querySelectorAll("[data-counter]").forEach(setUpCounter);
  document.querySelectorAll("[data-preview-of]").forEach(setUpImagePreview);
  document.querySelectorAll("[data-flash]").forEach(setUpFlash);
  for (const select of document.querySelectorAll("[data-submit-on-change]")) {
    select.addEventListener("change", () => select.form.requestSubmit());
  }
}
