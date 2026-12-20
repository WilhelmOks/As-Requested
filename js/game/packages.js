// Reading the package catalog: the one door every caller goes through to turn the package a duck is
// in, kept by its id, into what it is.

import { packageSets } from '../data/packages.js';
import { catalogPlace } from './style.js';

/** @typedef {import('../data/packages.js').Package} Package */
/** @typedef {import('../data/packages.js').PackageSet} PackageSet */

/** Every package, set after set. @type {Package[]} */
export const packages = packageSets.flatMap(set => set.packages);

/** @param {string} packageId */
export function packageById(packageId) {
  const found = packages.find(p => p.id === packageId);
  if (!found) throw new Error(`Unknown package "${packageId}".`);
  return found;
}

/** @param {string} setId */
export function packageSetById(setId) {
  const set = packageSets.find(s => s.id === setId);
  if (!set) throw new Error(`Unknown set of packages "${setId}".`);
  return set;
}

/**
 * Where a duck stands in the shop's order: by its style's place in the catalog, and among ducks of
 * one style, an unpacked one before one in any package, in the catalog's order of those. Two ducks
 * share a place only if they look alike and come in the same package.
 * @param {import('./state.js').ShelvedDuck} duck
 */
export function shelfPlace({ style, packedIn }) {
  return catalogPlace(style) * (packages.length + 1) + (packedIn ? packages.indexOf(packageById(packedIn)) + 1 : 0);
}
