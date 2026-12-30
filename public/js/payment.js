// The page to pay for a booking. Razorpay's own script (checkout.js) shows the window with the
// payment options. It only tells us that something happened: our server checks every payment with
// Razorpay before a booking is confirmed.
import { startLoading, stopLoading } from "./forms.js";
import { send } from "./photo-upload.js";

const WARNING = 2 * 60; // seconds before the end
const TRIES = 3; // to reach our server after paying, if the connection is bad

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

const post = (url, data = {}) => send("POST", url, new URLSearchParams(data));

async function verify(url, answer) {
  for (let left = TRIES; ; left--) {
    try {
      return await post(`${url}/verify`, answer);
    } catch (err) {
      if (left === 1) throw err;
      await wait(2000);
    }
  }
}

function setUpPay(page) {
  const url = page.dataset.pay;
  const button = page.querySelector("[data-pay-button]");
  const message = page.querySelector("[data-pay-message]");
  const end = performance.now() + Number(page.dataset.seconds) * 1000;
  let isBusy = false; // while Razorpay's window is open or a payment is being checked
  let hasPaid = false;

  const secondsLeft = () => Math.max(0, Math.ceil((end - performance.now()) / 1000));
  const showResult = () => location.assign(`${url}/failed`);

  function stop(text) {
    isBusy = false;
    stopLoading(button);
    message.querySelector("span").textContent = text;
    message.hidden = !text;
  }

  // The guest has paid, as far as the browser knows
  async function finish(answer) {
    hasPaid = true;
    startLoading(button, "Checking your payment…");
    try {
      location.assign((await verify(url, answer)).redirect);
    } catch (err) {
      stop(`${err.message} Please don't pay again. Press "Check my payment" below.`);
    }
  }

  async function pay() {
    isBusy = true;
    message.hidden = true;
    startLoading(button, "Opening the payment window…");
    try {
      if (!window.Razorpay) {
        throw new Error("The payment window couldn't be loaded. Check your internet or ad blocker, then reload this page.");
      }
      const { redirect, checkout } = await post(`${url}/order`);
      if (redirect) return location.assign(redirect);

      let hasFailed = false;
      const color = getComputedStyle(document.documentElement).getPropertyValue("--color-primary").trim();
      const razorpay = new window.Razorpay({
        ...checkout,
        theme: { color },
        handler: finish,
        modal: {
          // The window was closed without a payment that worked
          ondismiss: () => {
            if (hasPaid) return;
            if (hasFailed || secondsLeft() === 0) return showResult();
            stop("You closed the payment window, so your booking isn't paid yet. You can try again while your dates are held.");
          },
        },
      });
      razorpay.on("payment.failed", () => {
        hasFailed = true;
      });
      razorpay.open();
      // Razorpay's window covers the page now. The button must work again afterwards, even if
      // the window closes without telling us, which happens when Razorpay itself has a problem.
      stopLoading(button);
    } catch (err) {
      stop(err.message);
    }
  }

  function showTime() {
    const seconds = secondsLeft();
    const text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    page.querySelector("[data-time-left]").textContent = `${text} minutes`;
    const warning = page.querySelector("[data-time-warning]"); // read out by screen readers, once
    if (seconds <= WARNING && !warning.textContent) {
      warning.textContent = "You have less than two minutes left to pay.";
    }
    if (seconds > 0) return;
    clearInterval(timer);
    if (!isBusy) showResult();
  }

  const timer = setInterval(showTime, 1000);
  showTime();
  button.addEventListener("click", pay);
}

export function setUpPayment() {
  document.querySelectorAll("[data-pay]").forEach(setUpPay);
}
