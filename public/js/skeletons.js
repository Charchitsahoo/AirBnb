// What a page looks like while it loads: grey shapes in the places of the real content.
// They use the classes of the real pages, so that nothing moves when the content arrives.

// A grey bar as high as one line of the text around it, and as wide as so many letters
const bar = (letters) => `<span class="bone" data-width="${letters}">&nbsp;</span>`;
const paragraph = `${bar("full")}${bar("full")}${bar("half")}`;
const repeat = (times, html) => Array(times).fill(html).join("");
const page = (html, name = "") =>
  `<div class="container ${name}" aria-hidden="true" inert>${html}</div>`;

// ---------- Parts that several pages share ----------

const propertyCard = `
  <li class="card skeleton">
    <div class="photo"></div>
    <h3 class="card-title">${bar(20)}</h3>
    <p class="card-place">${bar(12)}</p>
    <div class="card-bottom"><p class="card-price">${bar(8)}</p><p>${bar(8)}</p></div>
  </li>`;

// "picture" is a photo of the place for guests, and a photo of the guest for hosts
const bookingRow = (picture) => `
  <li class="booking-row skeleton">
    ${picture}
    <div><h2>${bar(20)}</h2><p>${bar(20)}</p><p>${bar(12)}</p></div>
    <div class="booking-row-side"><span class="badge">${bar(8)}</span><strong>${bar(8)}</strong></div>
  </li>`;

const listingRow = `
  <li class="manage-row skeleton">
    <div class="photo"></div>
    <div><h2>${bar(20)}</h2><p>${bar(12)}</p><p>${bar(8)}</p></div>
    <p class="manage-price">${bar(8)}</p>
    <div class="actions"><span class="btn btn-small bone-box">Edit</span><span class="btn btn-small bone-box">Delete</span></div>
  </li>`;

const person = `
  <div class="host-row">
    <span class="avatar avatar-md"></span>
    <div><h2>${bar(12)}</h2><p>${bar(20)}</p></div>
  </div>`;

const review = `
  <li>
    <div class="review skeleton">
      <div class="host-row"><span class="avatar"></span><div><h3>${bar(12)}</h3><p class="review-date">${bar(8)}</p></div></div>
      ${paragraph}
    </div>
  </li>`;

const cards = (count) => `<ul class="listing-cards">${repeat(count, propertyCard)}</ul>`;
const rows = (count, row) => `<ul class="manage-list">${repeat(count, row)}</ul>`;
const guestRow = bookingRow('<span class="avatar avatar-md"></span>');

// Lists that can load again on their own, with a new search or another page.
// The names are used in data-results="..."
export const lists = {
  cards: cards(8),
  bookings: rows(4, bookingRow('<div class="photo"></div>')),
  reservations: rows(4, guestRow),
  listings: rows(4, listingRow),
  reviews: `<ul class="review-list">${repeat(3, review)}</ul>`,
};

// ---------- Whole pages ----------

const searchBar = `
  <div class="searchbar">
    <div class="search-field search-where"><span>${bar(8)}</span><input disabled></div>
    ${repeat(3, `<div class="search-field"><span>${bar(8)}</span><input disabled></div>`)}
    <span class="btn bone-box">Search</span>
  </div>`;

const categories = (name) => `
  <div class="categories ${name}">
    ${repeat(9, `<span class="category"><span class="bone-icon"></span>${bar(8)}</span>`)}
  </div>`;

const homePage = page(`
  <div class="hero skeleton"></div>
  <div class="hero-search">${searchBar}</div>
  ${categories("home-categories")}
  <div class="section">
    <div class="section-header"><div><h2>${bar(20)}</h2><p class="muted">${bar(20)}</p></div>${bar(8)}</div>
    ${lists.cards}
  </div>`);

const searchPage = page(`
  ${searchBar}
  ${categories("results-categories")}
  <div class="toolbar">
    <div><h1>${bar(8)}</h1><p>${bar(8)}</p></div>
    <div class="toolbar-controls"><span class="btn btn-small bone-box">Filters</span><span class="btn btn-small bone-box">Newest first</span></div>
  </div>
  ${lists.cards}`);

const listingPage = page(`
  <p class="back-link">${bar(8)}</p>
  <div class="section-header"><div><h1>${bar(20)}</h1><div class="listing-meta">${bar(20)}<span class="badge">${bar(8)}</span></div></div></div>
  <div class="gallery skeleton" data-count="1"><div class="photo"></div></div>
  <div class="listing-columns">
    <div class="listing-body">
      <section>${person}</section>
      <section><h2>${bar(12)}</h2>${paragraph}</section>
      <section>
        <h2>${bar(12)}</h2>
        <div class="facts">${repeat(4, `<div><span class="bone-icon icon"></span><p>${bar(8)}</p><p>${bar(12)}</p></div>`)}</div>
      </section>
    </div>
    <div class="booking panel">
      <p class="booking-price"><strong>${bar(8)}</strong></p>
      <div class="booking-fields">${repeat(3, `<label>${bar(8)}<input disabled></label>`)}</div>
      <span class="btn btn-block bone-box">Reserve</span>
    </div>
  </div>`);

const profilePage = page(`
  <div class="profile">
    <div class="panel profile-card">
      <span class="avatar avatar-lg"></span>
      <div><h1>${bar(12)}</h1><p>${bar(8)}</p></div>
      <span class="badge">${bar(4)}</span>
      <span class="btn btn-block bone-box">Edit</span>
    </div>
    <div class="profile-details">
      <div class="profile-section">
        <h2>${bar(12)}</h2>
        <div class="details-list">${repeat(6, `<div><p>${bar(8)}</p><p>${bar(20)}</p></div>`)}</div>
      </div>
    </div>
  </div>`);

const dashboardPage = page(`
  <div class="welcome">
    <span class="avatar avatar-md"></span>
    <div><p>${bar(12)}</p><h1>${bar(20)}</h1></div>
    <div class="actions">${repeat(3, '<span class="btn bone-box">Reservations</span>')}</div>
  </div>
  <div class="stats">${repeat(4, `<div class="panel"><dt>${bar(12)}</dt><dd>${bar(4)}</dd></div>`)}</div>
  <div class="section"><div class="section-header"><h2>${bar(20)}</h2></div>${rows(3, guestRow)}</div>
  <div class="section"><div class="section-header"><h2>${bar(12)}</h2></div>${cards(4)}</div>`);

// The bookings of a guest, their payments, and what hosts see
const backLink = `<p class="back-link">${bar(12)}</p>`;
const heading = `<h1>${bar(12)}</h1>`;
const tabs = `<div class="tabs">${repeat(6, `<span class="tab">${bar(8)}</span>`)}</div>`;
const bookingsPage = page(`
  <div class="title-row">${heading}<span class="btn btn-small bone-box">Your payments</span></div>
  ${tabs}
  ${lists.bookings}`);
const paymentsPage = page(`${backLink}${heading}${lists.bookings}`);
const reservationsPage = page(`${backLink}${heading}${tabs}${lists.reservations}`);
const listingsPage = page(`
  ${backLink}
  <div class="section-header">
    <div>${heading}<p class="muted">${bar(8)}</p></div>
    <span class="btn bone-box">Create New Listing</span>
  </div>
  ${lists.listings}`);

// For pages that look different every time
const pageLoader = page('<span class="page-loader-ring"></span>', "page-loader");

const pages = [
  [/^\/$/, homePage],
  [/^\/listings$/, searchPage],
  [/^\/listings\/[0-9a-f]{24}$/, listingPage],
  [/^\/listings\/[0-9a-f]{24}\/book$/, pageLoader],
  [/^\/bookings$/, bookingsPage],
  [/^\/bookings\/payments$/, paymentsPage],
  [/^\/bookings\/[0-9a-f]{24}$/, pageLoader],
  [/^\/profile$/, profilePage],
  [/^\/host\/dashboard$/, dashboardPage],
  [/^\/host\/bookings$/, reservationsPage],
  [/^\/host\/listings$/, listingsPage],
];

// The skeleton of the page at an address such as "/profile", or nothing if it has none
export function findSkeleton(path) {
  return pages.find(([pattern]) => pattern.test(path))?.[1];
}
