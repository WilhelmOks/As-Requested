// Reading the style catalog: the one door every caller goes through to turn a duck's style
// into options, a premium, or a verdict on whether it is plain.

import { styleKinds } from '../data/styles.js';

/** @typedef {Record<string, string | null>} DuckStyle  kind id → option id, or null for none */

/**
 * @param {string} kindId
 * @returns {import('../data/styles.js').StyleKind}
 */
export function kindById(kindId) {
  const kind = styleKinds.find(k => k.id === kindId);
  if (!kind) throw new Error(`Unknown style kind "${kindId}".`);
  return kind;
}

/**
 * @param {string} kindId
 * @param {string} optionId
 * @returns {import('../data/styles.js').StyleOption}
 */
export function optionById(kindId, optionId) {
  const option = kindById(kindId).options.find(o => o.id === optionId);
  if (!option) throw new Error(`Unknown ${kindId} option "${optionId}".`);
  return option;
}

/**
 * The options a style uses, one per kind it has set.
 * @param {DuckStyle} style
 */
export function optionsOf(style) {
  const picked = [];
  for (const kind of styleKinds) {
    const id = style[kind.id];
    if (id) picked.push(optionById(kind.id, id));
  }
  return picked;
}

/** An unstyled duck: every required kind at its default, every optional kind empty. @returns {DuckStyle} */
export function plainStyle() {
  /** @type {DuckStyle} */
  const style = {};
  for (const kind of styleKinds) style[kind.id] = kind.optional ? null : kind.options[0].id;
  return style;
}

/** @param {DuckStyle} style */
export function isPlain(style) {
  const plain = plainStyle();
  return styleKinds.every(kind => style[kind.id] === plain[kind.id]);
}

/**
 * Where a style stands in the catalog's order, kind by kind and option by option, with none before
 * a kind's first option. A plain duck comes first, and two styles share a place only if they look alike.
 * @param {DuckStyle} style
 */
export function catalogPlace(style) {
  let place = 0;
  for (const kind of styleKinds) {
    const id = style[kind.id];
    place = place * (kind.options.length + 1) + (id ? kind.options.indexOf(optionById(kind.id, id)) + 1 : 0);
  }
  return place;
}

/** What a style adds to a duck's price. @param {DuckStyle} style */
export function premiumOf(style) {
  return optionsOf(style).reduce((sum, option) => sum + option.premium, 0);
}

/**
 * Whether a duck wearing an option takes one of it from the storeroom: everything crafted does.
 * @param {import('../data/styles.js').StyleOption} option
 */
export function isItem(option) {
  return option.recipe !== null;
}

/** The kind an option belongs to. @param {import('../data/styles.js').StyleOption} option */
export function kindOf(option) {
  const kind = styleKinds.find(k => k.options.includes(option));
  if (!kind) throw new Error(`"${option.id}" belongs to no style kind.`);
  return kind;
}

/** The options of a style a duck takes from the storeroom. @param {DuckStyle} style */
export function itemsOf(style) {
  return optionsOf(style).filter(isItem);
}
