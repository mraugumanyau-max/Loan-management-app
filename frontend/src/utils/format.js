// The currency the business lends in. Change it here if needed.
const CURRENCY = "USD";

// Built into every browser: formats numbers as money
const moneyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: CURRENCY,
});

// "1600.00" → "$1,600.00"
// (The API sends money as text, e.g. "1600.00", so it stays exact. We only
//  turn it into a number here for DISPLAY. Never do money maths in the browser.)
export function formatMoney(value) {
  return moneyFormatter.format(Number(value));
}

// "2026-12-24T19:05:12" → "24 Dec 2026"
export function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}