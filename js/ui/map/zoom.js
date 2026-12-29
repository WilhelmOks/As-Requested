// How one goes nearer to a map and farther off: the steps the zoom buttons take from one part of it there is to look
// at to the next, and when the wheel or two fingers lead on to another map.

/** How many times as large a step has to show things at the least, as one nobody could see would look like a button that does nothing. */
const NOTICED = 1.05;
/** How many times nearer or farther than a map goes one has to want to be for the next one to come: fingers are never quite steady. */
const FIRM = 1.08;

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

/** Whether going from one scale to another leads past an end the map has. @param {number} from @param {number} to @param {number} end */
export const isPast = (from, to, end) => (to > from ? to > FIRM * Math.max(from, end) : to < Math.min(from, end) / FIRM);
