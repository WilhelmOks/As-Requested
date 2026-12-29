// The steps the zoom buttons take on a map: from one part of it there is to look at to the next.

/** How many times as large a step has to show things at the least, as one nobody could see would look like a button that does nothing. */
const NOTICED = 1.05;

/**
 * The part of a map that comes next, nearer or farther off; null where there is none.
 * @param {Record<string, number>} parts  how many pixels one unit of the map takes with each part shown, by the part's name
 * @param {number} scale  how many it takes now
 * @param {'in' | 'out'} way
 */
export function nextPart(parts, scale, way) {
  const beyond = Object.entries(parts).filter(([, to]) => (way === 'in' ? to >= scale * NOTICED : scale >= to * NOTICED));
  beyond.sort(([, p], [, q]) => (way === 'in' ? p - q : q - p));
  return beyond[0]?.[0] ?? null;
}
