// The check-in, check-out and guests fields. Marked with data-trip in the page.
//   data-price="2500"                             also shows the total price
//   data-booked='[["2027-01-05","2027-01-08"]]'   warns about nights that are taken
//   data-today="2027-01-01"                       the first day that can be booked
// This only helps people to choose. The server checks everything again.
const DAY = 24 * 60 * 60 * 1000;

const toDateText = (date) => {
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

function nextDay(text) {
  const [year, month, day] = text.split("-").map(Number);
  return toDateText(new Date(year, month - 1, day + 1));
}

// Price x nights, with the same rounding as on the server
function showEstimate(box, nights) {
  const estimate = box.querySelector("[data-estimate]");
  if (!estimate) return;
  const price = Number(box.dataset.price);
  const totalPrice = Math.round(price * nights * 100) / 100;
  const shownTotal = box.querySelector("[data-shown-total]");
  if (shownTotal) shownTotal.value = nights > 0 ? totalPrice : "";

  estimate.hidden = !(nights > 0);
  if (estimate.hidden) return;
  const money = (amount) => `₹${amount.toLocaleString("en-IN")}`;
  estimate.querySelector("[data-nights]").textContent =
    `${money(price)} × ${nights} ${nights === 1 ? "night" : "nights"}`;
  for (const total of estimate.querySelectorAll("[data-total]")) {
    total.textContent = money(totalPrice);
  }
}

// Stops the form from being sent while the dates include a taken night
function showIfTaken(box, checkIn, checkOut) {
  const problem = box.querySelector("[data-trip-problem]");
  if (!problem) return;
  const booked = JSON.parse(box.dataset.booked || "[]");
  const isTaken = Boolean(checkIn.value && checkOut.value) && booked.some(
    ([start, end]) => checkIn.value < end && checkOut.value > start
  );
  const message = isTaken ? "Some of these nights are already booked. Please choose other dates." : "";
  problem.querySelector("span").textContent = message;
  problem.hidden = !isTaken || Boolean(box.querySelector("[data-form-errors]")); // said already
  checkOut.setCustomValidity(message);
}

function setUpTrip(box) {
  const checkIn = box.querySelector("[name=checkIn]");
  const checkOut = box.querySelector("[name=checkOut]");
  if (!checkIn || !checkOut) return;
  const today = box.dataset.today || toDateText(new Date());

  const update = () => {
    checkIn.min = today;
    checkOut.min = nextDay(checkIn.value || today);
    if (checkOut.value && checkOut.value < checkOut.min) checkOut.value = "";
    showEstimate(box, Math.round((Date.parse(checkOut.value) - Date.parse(checkIn.value)) / DAY));
    showIfTaken(box, checkIn, checkOut);
  };
  for (const field of [checkIn, checkOut]) {
    field.addEventListener("change", () => {
      box.querySelector("[data-form-errors]")?.remove(); // it was about the old dates
      update();
    });
  }
  update();
}

export function setUpTrips() {
  document.querySelectorAll("[data-trip]").forEach(setUpTrip);
}
