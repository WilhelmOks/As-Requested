// The little pictures beside the names of things (see each def's `icon`, and ui/icon.js for how they get
// on the page). tools/icons.mjs draws them from their models. A few that are no things but signs are
// drawn as shapes instead, which the page outlines in ink.

/** How many units a side the grid every icon is drawn on has. */
export const ICON_GRID = 24;

/**
 * The picture of a thing, as SVG on the icon grid. It is unpacked before it is first painted, so that none
 * blinks when a row is drawn anew.
 * @param {string} id
 */
export const pictured = id => `<image href="pictures/icons/${id}.webp" width="${ICON_GRID}" height="${ICON_GRID}" decoding="sync"/>`;
