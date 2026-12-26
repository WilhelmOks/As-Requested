// The measure of the map, and how all of it is seen: everything is laid out in units of which a field
// is FIELD wide, looked down on at a slant, and lit from one side.

import { fields } from './fields.js';

/** Width of a field on the drawing. */
export const FIELD = 100;
/** How far a field's corners are from its middle. */
export const CORNER = FIELD / Math.sqrt(3);
/** The part of the map there is a picture of the land for: left, top, width and height. @type {[number, number, number, number]} */
export const EXTENT = [-640, -300, 1240, 1040];

/** How far up the picture a thing reaches for each unit it is high, which makes the slant. */
export const RISE = .95;
/** Towards the light: over the viewer's left shoulder, as with the ducks. East, south, up; one unit long. */
export const LIGHT = unit([-.62, -.2, .76]);

/** @param {number[]} v @returns {[number, number, number]} */
export function unit(v) {
  const long = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / long, v[1] / long, v[2] / long];
}

/** @param {string} id */
export function middle(id) {
  const field = fields.get(id);
  if (!field) throw new Error(`The map has no field ${id}.`);
  return { x: field.x * FIELD, y: field.y * FIELD };
}
