// The little picture beside a thing's name. Each def holds its own drawing (its `icon`): shapes on
// a square grid of ICON_GRID units a side. The page's style outlines them in ink and leaves them
// unfilled unless a shape says otherwise, so a drawing only names the colours it adds.

/** How many units a side the grid every icon is drawn on has. */
export const ICON_GRID = 24;

/**
 * An icon, ready to stand before a name.
 * @param {string} drawing  the shapes, as SVG markup on the icon grid
 */
export function iconSvg(drawing) {
  if (!drawing) throw new Error('An icon was asked for a thing that has no drawing.');
  return `<svg class="icon" viewBox="0 0 ${ICON_GRID} ${ICON_GRID}" aria-hidden="true">${drawing}</svg>`;
}
