// The API speaks in integer cents. Rupees exist only here, at the moment a
// number is turned into something a person reads, and in the one input that
// accepts an amount. Nothing in between ever holds a fractional amount.

export function formatCents(cents, { withSymbol = true } = {}) {
  if (cents == null || Number.isNaN(cents)) return withSymbol ? "Rs 0.00" : "0.00";

  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const rupees = Math.floor(abs / 100).toLocaleString("en-US");
  const paise = String(abs % 100).padStart(2, "0");

  return `${sign}${withSymbol ? "Rs " : ""}${rupees}.${paise}`;
}

// What a user types is rupees, possibly with decimals. One Math.round, in the
// same spirit as the server's single conversion point.
export function rupeesToCents(value) {
  const amount = Number(String(value).replace(/,/g, "").trim());
  if (!Number.isFinite(amount)) return NaN;
  return Math.round(amount * 100);
}

// For prefilling an amount field from a balance.
export function centsToRupeeInput(cents) {
  if (cents == null) return "";
  return (cents / 100).toFixed(2);
}
