// The one place numbers are turned into text, for the page and the log alike.

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const twoPlaces = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const upToTwoPlaces = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** Above the first of these, a number is written as a short decimal and the scale's name. */
const scales = [
  { value: 1e15, name: 'quadrillion' },
  { value: 1e12, name: 'trillion' },
  { value: 1e9, name: 'billion' },
  { value: 1e6, name: 'million' },
];

/** @param {number} n */
function large(n) {
  for (const scale of scales) {
    if (Math.abs(n) >= scale.value) return `${twoPlaces.format(n / scale.value)} ${scale.name}`;
  }
  return null;
}

/** A count of things: whole, with separators. @param {number} n */
export function count(n) {
  return large(n) ?? whole.format(Math.floor(n));
}

/**
 * Money: cents while small and not a round amount, whole dollars otherwise.
 * @param {number} n
 */
export function money(n) {
  const scaled = large(n);
  if (scaled) return `$${scaled}`;
  const hasCents = Math.abs(n) < 1000 && Math.round(n * 100) % 100 !== 0;
  return `$${hasCents ? twoPlaces.format(n) : whole.format(Math.round(n))}`;
}

/** A rate or other fractional amount, without trailing zeros. @param {number} n */
export function decimal(n) {
  return large(n) ?? upToTwoPlaces.format(n);
}

/** A multiplier as the change it makes: "+20%", "−30%", or "×3" once it at least doubles. @param {number} mul */
export function change(mul) {
  if (mul >= 2) return `×${upToTwoPlaces.format(mul)}`;
  const percent = Math.round((mul - 1) * 100);
  return percent >= 0 ? `+${percent}%` : `−${-percent}%`;
}

/** Elapsed game time as m:ss or h:mm:ss. @param {number} seconds */
export function clock(seconds) {
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
