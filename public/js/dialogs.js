// Pop-up windows.
//   <button data-open-dialog="some-id">       opens the <dialog id="some-id">
//   <button data-close-dialog>                closes the one it is in
//   <form data-confirm="Delete this?">        asks before the form is sent
export function setUpDialogs() {
  document.addEventListener("click", (event) => {
    const opener = event.target.closest("[data-open-dialog]");
    if (opener) document.getElementById(opener.dataset.openDialog).showModal();

    if (event.target.closest("[data-close-dialog]") || event.target.matches("dialog")) {
      event.target.closest("dialog").close(); // the button, or the dark area around the window
    }
  });

  const confirmDialog = document.getElementById("confirm-dialog");
  let waitingForm = null;

  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form.dataset.confirm || form === waitingForm) return;
    event.preventDefault();
    event.stopPropagation(); // nothing else should act on it until the answer is yes
    waitingForm = form;
    confirmDialog.querySelector("[data-confirm-text]").textContent = form.dataset.confirm;
    confirmDialog.returnValue = "";
    confirmDialog.showModal();
  }, { capture: true }); // runs before any other code that handles the form

  confirmDialog.addEventListener("close", () => {
    if (confirmDialog.returnValue === "yes") waitingForm.requestSubmit();
    waitingForm = null;
  });
}
