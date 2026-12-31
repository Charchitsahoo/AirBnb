// Drop-down menus are <details data-menu>, so they open without any script.
// This closes them after a click somewhere else, or when Escape is pressed.
const openMenus = () => document.querySelectorAll("details[data-menu][open]");

export function closeMenus() {
  for (const menu of openMenus()) menu.open = false;
}

export function setUpMenus() {
  document.addEventListener("click", (event) => {
    for (const menu of openMenus()) {
      if (!menu.contains(event.target)) menu.open = false;
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    for (const menu of openMenus()) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
}
