// The currency the business lends in. Change it here if needed.
const CURRENCY = "USD";

const moneyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: CURRENCY,
});

// "1600.00" → "$1,600.00"   (for DISPLAY only, never do money maths in the browser)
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

// "63-123456A78" → "63••••••••78"  (the same rule as the backend)
export function maskNationalId(value) {
  if (!value) return "";
  if (value.length <= 4) return "•".repeat(value.length);
  return value.slice(0, 2) + "•".repeat(value.length - 4) + value.slice(-2);
}