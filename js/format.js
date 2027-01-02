// The one place numbers are turned into text, for the page and the log alike, in the locale of
// the current language. A number has one decimal place at most, and none once it has two digits before it.

import { locale } from './lang.js';

/** From here up, counts and money are written short: "1.2M", "1,2 Mio.", "12 Mio. $". */
const COMPACT_FROM = 1e6;
/** From here up, a count with every digit is hard to take in at a glance, and says in words how large it is as well. */
const IN_WORDS_FROM = 1e9;
/** From here up, a number has no decimal place. */
const WHOLE_FROM = 10;

/** @type {Map<string, ReturnType<typeof makeFormats>>} */
const cache = new Map();

/** @param {string} loc */
function makeFormats(loc) {
  const dollars = { style: 'currency', currency: 'USD' };
  return {
    whole: new Intl.NumberFormat(loc, { maximumFractionDigits: 0 }),
    upToOnePlace: new Intl.NumberFormat(loc, { maximumFractionDigits: 1 }),
    onePlace: new Intl.NumberFormat(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    // Left to itself, the short form has a decimal place exactly where a number is to have one.
    compact: new Intl.NumberFormat(loc, { notation: 'compact' }),
    compactDown: new Intl.NumberFormat(loc, { notation: 'compact', roundingMode: 'floor' }),
    compactUp: new Intl.NumberFormat(loc, { notation: 'compact', roundingMode: 'ceil' }),
    inWordsDown: new Intl.NumberFormat(loc, { notation: 'compact', compactDisplay: 'long', roundingMode: 'floor' }),
    cents: new Intl.NumberFormat(loc, { ...dollars, minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    upToOnePlaceDollars: new Intl.NumberFormat(loc, { ...dollars, minimumFractionDigits: 0, maximumFractionDigits: 1 }),
    wholeDollars: new Intl.NumberFormat(loc, { ...dollars, maximumFractionDigits: 0 }),
    compactDollars: new Intl.NumberFormat(loc, { ...dollars, notation: 'compact' }),
    compactDollarsDown: new Intl.NumberFormat(loc, { ...dollars, notation: 'compact', roundingMode: 'floor' }),
    compactDollarsUp: new Intl.NumberFormat(loc, { ...dollars, notation: 'compact', roundingMode: 'ceil' }),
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

// What there is rounds down and what is asked for it rounds up, so that where the two read the same there is enough.

/** A count of things there are: whole, with separators, and never more than there are. @param {number} n */
export function count(n) {
  return Math.abs(n) >= COMPACT_FROM ? formats().compactDown.format(n) : formats().whole.format(Math.floor(n));
}

/** A count of things something takes, never fewer than it does. @param {number} n */
export function countAsked(n) {
  return n >= COMPACT_FROM ? formats().compactUp.format(n) : formats().whole.format(Math.ceil(n));
}

/** A count written out with every digit, however large: "1.234.567". @param {number} n */
export function fullCount(n) {
  return formats().whole.format(Math.floor(n));
}

/** How large such a count is, never more than it is: "1,6 Milliarden". Nothing where its digits alone say so. @param {number} n */
export function sizeInWords(n) {
  return n >= IN_WORDS_FROM ? formats().inWordsDown.format(n) : '';
}

/**
 * Money as any number is written, for an amount whose first decimal place matters, and to the cent below a dollar.
 * @param {number} n  not below zero
 */
export function money(n) {
  const f = formats();
  return n < 1 ? f.cents.format(n) : n < WHOLE_FROM ? f.upToOnePlaceDollars.format(n) : wholeMoney(n);
}

/** Money there is to spend, in whole dollars, and never more than there is. @param {number} n */
export function moneyHeld(n) {
  const f = formats();
  return n >= COMPACT_FROM ? f.compactDollarsDown.format(n) : f.wholeDollars.format(Math.floor(n));
}

/**
 * What something costs, never less than is charged: in whole dollars when it is a whole amount, to the
 * cent when it is not, and never rounded to look whole.
 * @param {number} n
 */
export function priceTag(n) {
  const f = formats();
  return n >= COMPACT_FROM ? f.compactDollarsUp.format(n) : Number.isInteger(n) ? f.wholeDollars.format(n) : f.cents.format(n);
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
  return n < 1 ? formats().cents.format(n) : wholeMoney(n);
}

/** Which way an amount goes: 1 in, -1 out, 0 where it shows as none. @param {number} n @param {number} parts  how many parts of one it is shown to */
const wayOf = (n, parts) => (Math.round(Math.abs(n) * parts) === 0 ? 0 : Math.sign(n));

/** Which way money goes as `signedRate` shows it: 1 in, -1 out, 0 where it shows as none. @param {number} n */
export const moneySign = n => wayOf(n, 100);

/** Which way an amount goes as `signedDecimal` shows it: 1 in, -1 out, 0 where it shows as none. @param {number} n */
export const rateSign = n => wayOf(n, 10);

/**
 * Money that moves per second, as roughMoney has it, with a plus or a minus before it. No sign before
 * what shows as none.
 * @param {number} n
 */
export function signedRate(n) {
  const sign = moneySign(n);
  return `${sign > 0 ? '+' : sign < 0 ? '−' : ''}${roughMoney(sign === 0 ? 0 : Math.abs(n))}`;
}

/** A rate or other amount that need not be whole, without a decimal place that says nothing. @param {number} n */
export function decimal(n) {
  const f = formats(), size = Math.abs(n);
  return (size >= COMPACT_FROM ? f.compact : size >= WHOLE_FROM ? f.whole : f.upToOnePlace).format(n);
}

/** A rate with a plus or a minus before it; no sign before what shows as none. @param {number} n */
export function signedDecimal(n) {
  const sign = rateSign(n);
  return sign > 0 ? `+${decimal(n)}` : sign < 0 ? `−${decimal(Math.abs(n))}` : decimal(0);
}

/** An amount that changes before one's eyes, whose decimal place stays even with nothing in it, for the amount to keep its width. @param {number} n */
export function running(n) {
  return Math.round(n * 10) / 10 < WHOLE_FROM ? formats().onePlace.format(n) : decimal(n);
}

/** The whole number an amount is nearest to, as resistance is shown wherever it is. @param {number} n */
export function nearest(n) {
  return Math.sign(n) * Math.round(Math.abs(n)) || 0;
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
