// The measure of the maps, and how all of them are seen: everything is laid out in units of which a field
// is FIELD wide, looked down on at a slant, and lit from one side. Every sector has a map of its own, and
// the world has one without any fields.

import { fieldById } from '../../data/fields.js';

/** Width of a field on the drawing. */
export const FIELD = 100;
/** How far a field's corners are from its middle. */
export const CORNER = FIELD / Math.sqrt(3);
/** What the map of the world is called among those of the sectors, which go by the ids of these. */
export const WORLD = 'world';
/** The part of every map there is a picture of the land for: left, top, width and height. @type {Record<string, [number, number, number, number]>} */
export const extents = {
  [WORLD]: [-1060, -616, 2120, 1216], usa: [-640, -300, 1240, 1040], canada: [-500, -310, 1100, 980], 'latin-america': [-600, -300, 1100, 1200],
  russia: [-600, -300, 1150, 880], 'eastern-asia': [-550, -300, 1100, 880],
  europe: [-680, -250, 1240, 1000], 'southern-asia': [-610, -270, 1140, 1060], australia: [-560, -270, 1080, 1000], africa: [-560, -270, 1050, 1010],
};

/** How far up the picture a thing reaches for each unit it is high, which makes the slant. */
export const RISE = .95;
/** Towards the light: over the viewer's left shoulder, as with the ducks. East, south, up; one unit long. */
export const LIGHT = unit([-.62, -.2, .76]);

/** @param {number[]} v @returns {[number, number, number]} */
export function unit(v) {
  const long = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / long, v[1] / long, v[2] / long];
}

/** The middle of a field on the map of its sector. @param {string} id */
export function middle(id) {
  const { x, y } = fieldById(id);
  return { x: x * FIELD, y: y * FIELD };
}
