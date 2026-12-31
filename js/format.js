// The one place numbers are turned into text, for the page and the log alike, in the locale of
// the current language.

import { locale } from './lang.js';

/** From here up, counts and money are written short: "1.23M", "1,23 Mio.", "1,23 Mio. $". */
const COMPACT_FROM = 1e6;

/** @type {Map<string, ReturnType<typeof makeFormats>>} */
const cache = new Map();

/** @param {string} loc */
function makeFormats(loc) {
  const dollars = { style: 'currency', currency: 'USD' };
  return {
    whole: new Intl.NumberFormat(loc, { maximumFractionDigits: 0 }),
    upToTwoPlaces: new Intl.NumberFormat(loc, { maximumFractionDigits: 2 }),
    twoPlaces: new Intl.NumberFormat(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    compact: new Intl.NumberFormat(loc, { notation: 'compact', maximumFractionDigits: 2 }),
    cents: new Intl.NumberFormat(loc, { ...dollars, minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    wholeDollars: new Intl.NumberFormat(loc, { ...dollars, maximumFractionDigits: 0 }),
    compactDollars: new Intl.NumberFormat(loc, { ...dollars, notation: 'compact', maximumFractionDigits: 2 }),
    percent: new Intl.NumberFormat(loc, { style: 'percent', maximumFractionDigits: 0 }),
    signedPercent: new Intl.NumberFormat(loc, { style: 'percent', maximumFractionDigits: 0, signDisplay: 'always' }),
    list: new Intl.ListFormat(loc, { type: 'conjunction' }),
  };
}

function formats() {
  const loc = locale();
  let found = cache.get(loc);
  if (!found) {
    found = makeFormats(loc);
    cache.set(loc, found);
  }
  return found;
}

/** A count of things: whole, with separators. @param {number} n */
export function count(n) {
  return Math.abs(n) >= COMPACT_FROM ? formats().compact.format(n) : formats().whole.format(Math.floor(n));
}

/** A count written out with every digit, however large: "1.234.567". @param {number} n */
export function fullCount(n) {
  return formats().whole.format(Math.floor(n));
}

/**
 * Money, always to the cent, a round amount too, so that an amount keeps its width as it changes.
 * @param {number} n
 */
export function money(n) {
  const f = formats();
  return Math.abs(n) >= COMPACT_FROM ? f.compactDollars.format(n) : f.cents.format(n);
}

/**
 * What something costs, exactly as it is charged: in whole dollars when it is a whole amount, to the
 * cent when it is not, and never rounded to look whole.
 * @param {number} n
 */
export function priceTag(n) {
  const f = formats();
  return Math.abs(n) >= COMPACT_FROM ? f.compactDollars.format(n) : Number.isInteger(n) ? f.wholeDollars.format(n) : f.cents.format(n);
}

/** Money in whole dollars, to the nearest, for an amount whose cents do not matter. @param {number} n */
export function wholeMoney(n) {
  const f = formats();
  return Math.abs(n) >= COMPACT_FROM ? f.compactDollars.format(n) : f.wholeDollars.format(Math.round(n));
}

/**
 * Money at a glance: in whole dollars, and to the cent below a dollar, where whole dollars would say
 * next to nothing.
 * @param {number} n  not below zero
 */
export function roughMoney(n) {
  return n < 1 ? money(n) : wholeMoney(n);
}

/**
 * Which way an amount that moves per second goes as shown: 1 in, -1 out, 0 where it shows as none.
 * @param {number} n
 */
export function rateSign(n) {
  return Math.sign(Math.round(n * 100));
}

/**
 * Money that moves per second, as roughMoney has it, with a plus or a minus before it. No sign before
 * what shows as none.
 * @param {number} n
 */
export function signedRate(n) {
  const sign = rateSign(n);
  const shown = roughMoney(Math.abs(n));
  return sign > 0 ? `+${shown}` : sign < 0 ? `−${shown}` : money(0);
}

/** A rate or other fractional amount, without trailing zeros. @param {number} n */
export function decimal(n) {
  return Math.abs(n) >= COMPACT_FROM ? formats().compact.format(n) : formats().upToTwoPlaces.format(n);
}

/** A rate with a plus or a minus before it; no sign before what shows as none. @param {number} n */
export function signedDecimal(n) {
  const sign = rateSign(n);
  return sign > 0 ? `+${decimal(n)}` : sign < 0 ? `−${decimal(Math.abs(n))}` : decimal(0);
}

/** An amount to the tenth at most, for what goes up and down all the time. @param {number} n */
export function tenths(n) {
  return decimal(Math.round(n * 10) / 10);
}

/** An amount with fewer places the larger it is, so that one figure takes up about as much room as another. @param {number} n */
export function brief(n) {
  const places = Math.abs(n) >= 100 ? 1 : Math.abs(n) >= 10 ? 10 : 100;
  return decimal(Math.round(n * places) / places);
}

/** The whole number an amount is nearest to, as resistance is shown wherever it is. @param {number} n */
export function nearest(n) {
  return Math.sign(n) * Math.round(Math.abs(n)) || 0;
}

/** A small amount always to the hundredth, so that it keeps its width as it changes. @param {number} n */
export function hundredths(n) {
  return formats().twoPlaces.format(n);
}

/** Items joined as a sentence lists them: "a, b and c". @param {string[]} items */
export function list(items) {
  return formats().list.format(items);
}

/** A share of a whole, given as a fraction. @param {number} fraction */
export function percent(fraction) {
  return formats().percent.format(fraction);
}

/** A multiplier as the change it makes, in percent however large: "+20%", "−30%", "+100%" for a doubling, "+250%". @param {number} mul */
export function change(mul) {
  return formats().signedPercent.format(mul - 1).replace('-', '−');
}

/**
 * A span of time still to come, to the minute and never none: "1 h 45 min", "12 min".
 * @param {number} seconds @param {string} h  what hours are written as @param {string} min  likewise minutes
 */
export function hoursAndMinutes(seconds, h, min) {
  const total = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(total / 60);
  return hours > 0 ? `${count(hours)} ${h} ${total % 60} ${min}` : `${total} ${min}`;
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
