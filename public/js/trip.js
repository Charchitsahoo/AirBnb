// The check-in, check-out and guests fields. Marked with data-trip in the page.
const DAY = 24 * 60 * 60 * 1000;

const toDateText = (date) => {
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

function nextDay(text) {
  const [year, month, day] = text.split("-").map(Number);
  return toDateText(new Date(year, month - 1, day + 1));
}

// Price x nights. Only an estimate: nothing is booked and availability isn't checked.
function showEstimate(box, nights) {
  const estimate = box.querySelector("[data-estimate]");
  if (!estimate) return;
  estimate.hidden = !(nights > 0);
  if (estimate.hidden) return;

  const price = Number(box.dataset.price);
  const money = (amount) => `₹${amount.toLocaleString("en-IN")}`;
  estimate.querySelector("[data-nights]").textContent =
    `${money(price)} × ${nights} ${nights === 1 ? "night" : "nights"}`;
  for (const total of estimate.querySelectorAll("[data-total]")) {
    total.textContent = money(price * nights);
  }
}

function setUpTrip(box) {
  const checkIn = box.querySelector("[name=checkIn]");
  const checkOut = box.querySelector("[name=checkOut]");
  const today = toDateText(new Date());

  const update = () => {
    checkIn.min = today;
    checkOut.min = nextDay(checkIn.value || today);
    if (checkOut.value && checkOut.value < checkOut.min) checkOut.value = "";
    const nights = Math.round((Date.parse(checkOut.value) - Date.parse(checkIn.value)) / DAY);
    showEstimate(box, nights);
  };
  checkIn.addEventListener("change", update);
  checkOut.addEventListener("change", update);
  update();
}

export function setUpTrips() {
  document.querySelectorAll("[data-trip]").forEach(setUpTrip);
}
