// Opens the pages that show data from the database without leaving the current one. That way a
// skeleton can be shown until the server answers, and "Try again" if it doesn't.
//
// It uses the Navigation API, which reports every link, search form and Back button:
// https://developer.mozilla.org/docs/Web/API/Navigation_API
// Browsers without it open these pages the normal way, and so does every other page. Forms that
// change something are never touched here, so nothing can be booked or paid twice.
import { resetForms } from "./forms.js";
import { setUpImages } from "./images.js";
import { closeMenus } from "./menus.js";
import { findSkeleton, lists } from "./skeletons.js";

const getMain = () => document.getElementById("content");
let foreignPage; // the address of a page that isn't ours, which the browser has to open itself

function announce(text) {
  document.querySelector("[data-page-status]").textContent = text; // for screen readers
}

// Moves within the page that is open already, such as to #reviews
function staysOnPage({ hashChange, navigationType, destination }) {
  return hashChange || (destination.sameDocument && navigationType !== "traverse");
}

function canLoad(event, path) {
  return (
    event.canIntercept &&
    !event.formData && // a form that changes something
    event.downloadRequest === null &&
    event.navigationType !== "reload" &&
    event.destination.url !== foreignPage &&
    // Both pages, because Back must be able to load the one that is open now
    findSkeleton(location.pathname) &&
    findSkeleton(path) &&
    !document.querySelector("[data-listing-form]") // may hold photos that aren't uploaded yet
  );
}

// Gives back the new page, or nothing if the server sends us somewhere else
async function fetchPage(url, signal) {
  const response = await fetch(url, { signal, headers: { Accept: "text/html" } });
  if (response.redirected) return location.replace(response.url); // such as the login page
  const page = new DOMParser().parseFromString(await response.text(), "text/html");
  if (page.getElementById("content")) return page;
  if (!response.ok) throw new Error("The server didn't send one of our pages.");
  // Where the React site is in front of this one, the home page is one of its pages
  foreignPage = url;
  location.replace(url);
}

function showSkeleton(area, html) {
  area.innerHTML = html;
  area.setAttribute("aria-busy", "true");
  announce("Loading…");
}

function showProblem(area) {
  area.replaceChildren(document.getElementById("load-problem").content.cloneNode(true));
  area.removeAttribute("aria-busy");
  announce("");
  if (area === getMain()) document.title = "Page not loaded - Wanderlust";
  resetForms(); // so that the search can be changed and sent again
}

function showPage(page, setUpPage) {
  document.title = page.title;
  document.body.className = page.body.className;
  document.querySelector("body > .flash")?.remove();
  const flash = page.querySelector("body > .flash");
  if (flash) getMain().before(document.adoptNode(flash));
  for (const part of [".navbar", "#content", ".footer"]) {
    document.querySelector(part).replaceWith(document.adoptNode(page.querySelector(part)));
  }
  setUpPage();
  announce(document.title);
}

// Another page of reviews. The rest of the listing stays, with the dates that were typed in.
function showReviews(page, area) {
  const reviews = document.adoptNode(page.querySelector("[data-results=reviews]"));
  area.replaceWith(reviews);
  setUpImages(reviews);
  announce("More reviews were loaded.");
}

// setUpPage starts the scripts of a new page
export function setUpPageLoads(setUpPage) {
  if (!window.navigation) return;
  let latest; // the page that was asked for last

  navigation.addEventListener("navigate", (event) => {
    if (staysOnPage(event)) return;
    latest = event;
    const { pathname, href } = new URL(event.destination.url);
    if (!canLoad(event, pathname)) return;

    // A new search, tab or page of the same list only replaces that list for now
    const list = pathname === location.pathname && getMain().querySelector("[data-results]");
    const isReviews = list && list.dataset.results === "reviews";
    const area = list || getMain();

    async function handler() {
      closeMenus();
      document.body.classList.toggle("home", pathname === "/"); // it has a little less space at the top
      showSkeleton(area, list ? lists[list.dataset.results] : findSkeleton(pathname));
      if (isReviews) document.getElementById("reviews").scrollIntoView();
      else if (event.navigationType !== "traverse") window.scrollTo(0, 0);

      try {
        const page = await fetchPage(href, event.signal);
        if (!page || latest !== event) return;
        if (isReviews && page.querySelector("[data-results=reviews]")) showReviews(page, area);
        else showPage(page, setUpPage);
      } catch {
        // If another page was asked for in the meantime, that one takes over
        if (latest === event) showProblem(area);
      }
    }
    event.intercept({ handler, scroll: isReviews ? "manual" : "after-transition" });
  });
}
