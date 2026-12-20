// Draws simple solids (ellipsoids, cylinders and cones, boxes, shells of cloth, loops and rings,
// lines, flat decals and panels, and pictures drawn elsewhere) as SVG, seen from above at an angle through an
// orthographic camera, with soft shading like glossy vinyl. Shapes are painted back to front
// by the depth of their centre, which suits a toy made of a few rounded parts; `bias` moves a
// shape later (positive) or earlier in that order where its centre alone would put it wrong.

import { add, cross, dot, length, planeOf, scale, sub, tilt, turn, unit } from '../vec3.js';

/** @typedef {import('../vec3.js').Vec3} Vec3 */

/**
 * @typedef {object} Material
 * @property {string} base   the colour where the light falls square-on
 * @property {string} [light] the colour at its brightest; a paler base if left out
 * @property {string} [dark]  the colour in shadow; a deeper base if left out
 */

/**
 * @typedef {{ bias?: number, tag?: string }} Placement  `tag` names a group whose outline the caller wants back
 * @typedef {Placement & { type: 'ellipsoid', c: Vec3, r: Vec3, axes?: [Vec3, Vec3, Vec3], tilt?: number, turn?: number, mat: Material, shine?: number }} Ellipsoid
 *   Radii along its own axes; those are x, y, z, turned by `tilt` (nose up) then `turn` (towards +y), unless given. `shine` sizes the highlight; zero for none.
 * @typedef {Placement & { type: 'cylinder', c: Vec3, axis: Vec3, r?: number, r0?: number, r1?: number, mat: Material, sleeve?: boolean, hollow?: boolean }} Cylinder
 *   From the base centre `c` along `axis`; radius `r`, or `r0` at the base and `r1` at the top (zero makes a cone). A `sleeve` draws only the side facing the viewer; a `hollow` one shows its open top dark.
 * @typedef {Placement & { type: 'box', c: Vec3, e: [Vec3, Vec3, Vec3], mat: Material }} Box
 *   Centre and three half-edge vectors.
 * @typedef {{ colour: string, width: number, dash?: string, opacity?: number, flat?: boolean }} Cord
 *   How a loop or ring is drawn: as a round cord, shaded like a tube unless `flat`.
 * @typedef {Placement & Cord & { type: 'loop', points: Vec3[], nearOnly?: boolean, behind?: number }} Loop
 *   A closed curve through `points`. Its near half takes `bias`; its far half keeps its place behind, `behind` further back, or with `nearOnly` is not drawn.
 * @typedef {Placement & Cord & { type: 'ring', c: Vec3, normal: Vec3, r: number }} Ring
 *   A circle, drawn as a loop.
 * @typedef {Placement & { type: 'line', points: Vec3[], colour: string, width: number, dash?: string }} Line
 * @typedef {Placement & { type: 'decal', c: Vec3, normal: Vec3, r: number, colour: string, opacity?: number }} Decal
 *   A flat disc facing `normal`, seen only from the front.
 * @typedef {{ opacity?: number, holes?: Vec3[][], hull?: boolean, edge?: string, edgeOpacity?: number, width?: number }} Sheet
 *   How a panel is cut and edged: clear inside its `holes`; with `hull`, the outline round all its points; `edge` colours a line `width` wide along it.
 * @typedef {Placement & Sheet & { type: 'panel', points: Vec3[] } & (
 *   { colour: string, normal?: Vec3 } | { mat: Material, normal: Vec3 } | { across: [number, string, number?][] })} Panel
 *   A flat patch with its corners at `points`, seen only from the front where it says which way that is by a `normal`. Filled with one `colour`,
 *   with `mat` as lit facing that way, or with the stops of a gradient `across` it from left to right.
 * @typedef {Placement & { type: 'shell', rings: Vec3[][], mat: Material, inside?: Material, behind?: number, open?: boolean }} Shell
 *   A hollow surface through rings of points, each going round anticlockwise seen from above, from the foot up; an `open` one is a sheet, its rings not closed.
 *   What shows of its inside is drawn in `inside`.
 *   Its far half is drawn `behind` that far back, so that there is room for things between the two.
 * @typedef {Placement & { type: 'picture', c: Vec3, href: string, frame: Bounds }} Picture
 *   An image already drawn in this view, covering `frame` on the page, placed in depth at `c`.
 * @typedef {Ellipsoid | Cylinder | Box | Loop | Ring | Line | Decal | Panel | Shell | Picture} Solid
 */

/** @typedef {[number, number, number, number]} Bounds  left, top, right, bottom */

/**
 * @typedef {object} View
 * @property {Vec3} toward  unit vector from the scene towards the camera
 * @property {Vec3} right   screen right
 * @property {Vec3} up      screen up
 * @property {Vec3} light   unit vector towards the light
 * @property {Vec3} half    halfway between light and camera: where highlights sit
 */

/**
 * A camera `azimuth` degrees round from +x towards +y, `elevation` degrees above the ground.
 * The light comes from over the viewer's left shoulder, so it moves with the camera.
 * @param {number} azimuth @param {number} elevation @returns {View}
 */
export function camera(azimuth, elevation) {
  const th = azimuth * Math.PI / 180, ph = elevation * Math.PI / 180;
  /** @type {Vec3} */
  const toward = [Math.cos(ph) * Math.cos(th), Math.cos(ph) * Math.sin(th), Math.sin(ph)];
  /** @type {Vec3} */
  const right = [-Math.sin(th), Math.cos(th), 0];
  const up = cross(toward, right);
  const light = unit(add(add(scale(right, -0.45), scale(up, 0.6)), scale(toward, 0.65)));
  return { toward, right, up, light, half: unit(add(light, toward)) };
}

/**
 * @param {Solid[]} solids
 * @param {View} view
 * @returns {{ defs: string, body: string, bounds: Bounds, tagged: Record<string, Bounds> }}
 */
export function render(solids, view) {
  /** @param {Vec3} p @returns {[number, number]} */
  const project = p => [dot(p, view.right), -dot(p, view.up)];
  /** @param {Vec3} p */
  const depthOf = p => dot(p, view.toward);
  /** @type {Map<string, string>} */
  const defs = new Map();
  /** @type {{ depth: number, svg: string }[]} */
  const items = [];
  /** @type {Bounds} */
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  /** @type {Record<string, Bounds>} */
  const tagged = {};

  /** @param {Solid} solid @param {[number, number][]} points */
  const frame = (solid, points) => {
    const boxes = [bounds];
    if (solid.tag) boxes.push(tagged[solid.tag] ??= [Infinity, Infinity, -Infinity, -Infinity]);
    for (const box of boxes) {
      for (const [x, y] of points) {
        box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y);
        box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
      }
    }
  };

  /** @param {'radialGradient' | 'linearGradient'} kind @param {string} attrs @param {[number, string, number?][]} stops */
  const gradient = (kind, attrs, stops) => {
    const inner = `${attrs}>${stops.map(([at, colour, alpha = 1]) =>
      `<stop offset="${r2(at)}" stop-color="${colour}"${alpha < 1 ? ` stop-opacity="${alpha}"` : ''}/>`).join('')}`;
    // Named by content: copies of one duck inlined in the same page share their gradients.
    const id = `s${hash(kind + inner)}`;
    defs.set(id, `<${kind} id="${id}" ${inner}</${kind}>`);
    return `url(#${id})`;
  };

  /** @param {Vec3} n */
  const brightness = n => 0.18 + 0.82 * Math.max(0, dot(n, view.light));

  for (const solid of solids) {
    const bias = solid.bias ?? 0;
    switch (solid.type) {
      case 'ellipsoid': {
        const axes = solid.axes ?? axesOf(solid);
        const A = axes.map((axis, i) => scale(axis, solid.r[i]));
        const PA = A.map(project);
        let a = 0, b = 0, d = 0;
        for (const [x, y] of PA) { a += x * x; b += x * y; d += y * y; }
        const shape = ellipseOfShape(a, b, d);
        const c = project(solid.c);
        const inverse = invert(shape.root);
        // Where on the outline's unit disc the point facing `n` lands.
        /** @param {Vec3} n */
        const facing = n => {
          const u = A.map(axis => dot(axis, n));
          const size = Math.hypot(...u);
          const off = PA.reduce((sum, p, i) => [sum[0] + p[0] * u[i] / size, sum[1] + p[1] * u[i] / size], [0, 0]);
          return apply(inverse, off);
        };
        const tone = toneOf(solid.mat);
        const lit = clampToDisc(facing(view.light), 0.9);
        const placed = `gradientTransform="matrix(${[...shape.root, c[0], c[1]].map(r2).join(' ')})"`;
        const fill = gradient('radialGradient', `gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" fx="${r2(lit[0])}" fy="${r2(lit[1])}" ${placed}`,
          [[0, tone(1)], [0.35, tone(0.84)], [0.72, tone(0.5)], [1, tone(0.2)]]);
        let svg = ellipseSvg(c, shape, `fill="${fill}"`);
        const shine = solid.shine ?? 0.2;
        if (shine > 0 && dot(view.half, view.toward) > 0) {
          const spot = add2(c, apply(shape.root, facing(view.half)));
          const m = shape.root.map(x => x * shine);
          const glow = gradient('radialGradient', 'cx="0.5" cy="0.5" r="0.5"', [[0, '#ffffff', 0.9], [0.45, '#ffffff', 0.55], [1, '#ffffff', 0]]);
          svg += `<circle r="1" transform="matrix(${[...m, spot[0], spot[1]].map(r2).join(' ')})" fill="${glow}"/>`;
        }
        frame(solid, extentOf(c, shape));
        items.push({ depth: depthOf(solid.c) + bias, svg });
        break;
      }
      case 'cylinder': {
        const ah = unit(solid.axis), height = length(solid.axis);
        const [u, w] = planeOf(ah);
        const r0 = solid.r0 ?? solid.r ?? 0, r1 = solid.r1 ?? solid.r ?? 0;
        const top = add(solid.c, solid.axis);
        const bottomRing = circle(solid.c, u, w, r0), topRing = circle(top, u, w, r1);
        const centre = add(solid.c, scale(solid.axis, 0.5));
        const tone = toneOf(solid.mat);
        // Shade the side across its width, by the normal that faces the viewer at each point.
        const w1 = unit(sub(view.toward, scale(ah, dot(view.toward, ah))));
        const w2 = cross(ah, w1);
        const slope = Math.atan2(r0 - r1, height);
        /** @type {[number, string][]} */
        const stops = [];
        for (let i = 0; i <= 8; i++) {
          const t = Math.asin(-1 + i / 4);
          const n = add(scale(add(scale(w1, Math.cos(t)), scale(w2, Math.sin(t))), Math.cos(slope)), scale(ah, Math.sin(slope)));
          stops.push([i / 8, tone(brightness(n))]);
        }
        const mid = project(centre), across = project(scale(w2, Math.max(r0, r1)));
        const fill = gradient('linearGradient',
          `gradientUnits="userSpaceOnUse" x1="${r2(mid[0] - across[0])}" y1="${r2(mid[1] - across[1])}" x2="${r2(mid[0] + across[0])}" y2="${r2(mid[1] + across[1])}"`, stops);
        let svg;
        if (solid.sleeve) {
          /** @param {Vec3[]} ring @param {Vec3} at */
          const nearArc = (ring, at) => runsOf(ring.map(p => depthOf(p) >= depthOf(at) - 1e-6))[0].map(i => project(ring[i]));
          const arcs = [nearArc(topRing, top), nearArc(bottomRing, solid.c).reverse()];
          svg = `<path d="${pathOf(arcs[0].concat(arcs[1]))}" fill="${fill}"/>`;
          frame(solid, arcs.flat());
        } else {
          const outline = hull(bottomRing.concat(topRing).map(project));
          svg = `<path d="${pathOf(outline)}" fill="${fill}"/>`;
          frame(solid, outline);
          const capUp = dot(ah, view.toward) > 0;
          const capR = capUp ? r1 : r0;
          if (capR > 0) {
            const capC = project(capUp ? top : solid.c);
            const shape = ellipseOf(project(scale(u, capR)), project(scale(w, capR)));
            const capTone = solid.hollow ? tone(0.08) : tone(brightness(capUp ? ah : scale(ah, -1)));
            svg += ellipseSvg(capC, shape, `fill="${capTone}"`);
          }
        }
        items.push({ depth: depthOf(centre) + bias, svg });
        break;
      }
      case 'box': {
        const faces = [];
        for (let i = 0; i < 3; i++) {
          for (const sign of [1, -1]) {
            const n = unit(scale(solid.e[i], sign));
            if (dot(n, view.toward) <= 0) continue;
            const [j, k] = [0, 1, 2].filter(x => x !== i);
            const centre = add(solid.c, scale(solid.e[i], sign));
            const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([p, q]) =>
              project(add(centre, add(scale(solid.e[j], p), scale(solid.e[k], q)))));
            frame(solid, corners);
            faces.push(`<path d="${pathOf(corners)}" fill="${toneOf(solid.mat)(brightness(n))}"/>`);
          }
        }
        items.push({ depth: depthOf(solid.c) + bias, svg: faces.join('') });
        break;
      }
      case 'loop':
      case 'ring': {
        const points = pointsOf(solid);
        const centre = scale(points.reduce(add, [0, 0, 0]), 1 / points.length);
        const centreDepth = depthOf(centre);
        const spread = 0.6 * Math.max(...points.map(p => length(sub(p, centre))));
        const behind = solid.type === 'loop' ? solid.behind ?? 0 : 0;
        for (const near of solid.type === 'loop' && solid.nearOnly ? [true] : [true, false]) {
          for (const run of runsOf(points.map(p => (depthOf(p) >= centreDepth) === near))) {
            const drawn = run.map(i => project(points[i]));
            frame(solid, drawn);
            items.push({ depth: near ? centreDepth + spread + bias : centreDepth - spread - behind, svg: cordSvg(solid, pathOf(drawn, false)) });
          }
        }
        break;
      }
      case 'line': {
        const points = solid.points.map(project);
        frame(solid, points);
        const depth = solid.points.reduce((sum, p) => sum + depthOf(p), 0) / solid.points.length;
        items.push({
          depth: depth + bias,
          svg: `<path d="${pathOf(points, false)}" fill="none" stroke="${solid.colour}" stroke-width="${r2(solid.width)}" stroke-linejoin="round"${endsOf(solid.dash)}/>`,
        });
        break;
      }
      case 'decal': {
        const n = unit(solid.normal);
        if (dot(n, view.toward) <= 0.02) break;
        const [u, w] = planeOf(n);
        const c = project(solid.c);
        const shape = ellipseOf(project(scale(u, solid.r)), project(scale(w, solid.r)));
        frame(solid, extentOf(c, shape));
        items.push({
          depth: depthOf(solid.c) + bias,
          svg: ellipseSvg(c, shape, `fill="${solid.colour}"${solid.opacity === undefined ? '' : ` opacity="${solid.opacity}"`}`),
        });
        break;
      }
      case 'panel': {
        const normal = 'normal' in solid && solid.normal ? unit(solid.normal) : null;
        if (normal && dot(normal, view.toward) <= 0.02) break;
        const points = solid.hull ? hull(solid.points.map(project)) : solid.points.map(project);
        frame(solid, points);
        let fill;
        if ('across' in solid) {
          const xs = points.map(([x]) => x);
          fill = gradient('linearGradient', `gradientUnits="userSpaceOnUse" x1="${r2(Math.min(...xs))}" y1="0" x2="${r2(Math.max(...xs))}" y2="0"`, solid.across);
        } else if ('mat' in solid) {
          if (!normal) throw new Error('A panel in a material has to say which way it faces, for the light on it.');
          fill = toneOf(solid.mat)(brightness(normal));
        } else {
          fill = solid.colour;
        }
        const opacity = solid.opacity === undefined ? '' : ` fill-opacity="${r2(solid.opacity)}"`;
        const holes = solid.holes ? ` fill-rule="evenodd"` : '';
        const edge = solid.edge ? ` stroke="${solid.edge}" stroke-width="${solid.width ?? 0.6}" stroke-opacity="${solid.edgeOpacity ?? 1}" stroke-linejoin="round"` : '';
        const depth = solid.points.reduce((sum, p) => sum + depthOf(p), 0) / solid.points.length;
        items.push({
          depth: depth + bias,
          svg: `<path d="${pathOf(points)}${(solid.holes ?? []).map(hole => pathOf(hole.map(project))).join('')}" fill="${fill}"${opacity}${holes}${edge}/>`,
        });
        break;
      }
      case 'shell': {
        // Parted by an upright plane through its middle: seen from above, nothing beyond the plane can
        // hide what stands on this side of it, whichever way the folds of either half face.
        /** @type {Record<'near' | 'far', { depth: number, tone: string, d: string }[]>} */
        const faces = { near: [], far: [] };
        const outside = toneOf(solid.mat), inside = toneOf(solid.inside ?? solid.mat);
        const points = solid.rings.flat();
        const middle = scale(points.reduce(add), 1 / points.length);
        /** @type {Vec3} */
        const ahead = [view.toward[0], view.toward[1], 0];
        for (const corners of facesOf(solid)) {
          const across = cross(sub(corners[2], corners[0]), sub(corners[3], corners[1]));
          if (length(across) < 1e-9) continue;
          const n = unit(across), out = dot(n, view.toward) > 0;
          // In steps too fine to see, so that neighbours share a tone and are drawn as one shape.
          const lit = Math.round(brightness(out ? n : scale(n, -1)) * SHELL_TONES) / SHELL_TONES;
          const drawn = corners.map(project), at = scale(corners.reduce(add), 0.25);
          frame(solid, drawn);
          faces[dot(sub(at, middle), ahead) > 0 ? 'near' : 'far'].push({ depth: depthOf(at), tone: (out ? outside : inside)(lit), d: pathOf(out ? drawn : drawn.reverse()) });
        }
        const depth = depthOf(middle) + bias;
        // The far half first, which keeps it under the near one where the two are at the same depth.
        items.push({ depth: depth - (solid.behind ?? 0), svg: facesSvg(faces.far) }, { depth, svg: facesSvg(faces.near) });
        break;
      }
      case 'picture': {
        const [x0, y0, x1, y1] = solid.frame;
        frame(solid, [[x0, y0], [x1, y1]]);
        items.push({
          depth: depthOf(solid.c) + bias,
          svg: `<image href="${solid.href}" x="${r2(x0)}" y="${r2(y0)}" width="${r2(x1 - x0)}" height="${r2(y1 - y0)}" preserveAspectRatio="none"/>`,
        });
        break;
      }
      default:
        throw new Error(`Unknown solid "${/** @type {{ type: string }} */ (solid).type}".`);
    }
  }

  items.sort((x, y) => x.depth - y.depth);
  return { defs: [...defs.values()].join(''), body: items.map(item => item.svg).join(''), bounds, tagged };
}

// ---------- depth ----------

/**
 * How near the viewer the solids are at each pixel of a grid on the page, the way `render`
 * draws them, in its depth; -Infinity where there is none. Pictures are left out: they know
 * their own depth.
 * @param {Solid[]} solids @param {View} view
 * @param {{ frame: Bounds, width: number, height: number }} grid
 * @returns {Float32Array}
 */
export function depthMap(solids, view, grid) {
  const { toward, right, up } = view;
  const { frame, width, height } = grid;
  const px = (frame[2] - frame[0]) / width;
  const out = new Float32Array(width * height).fill(-Infinity);
  /** @param {Vec3} p @returns {[number, number]} */
  const project = p => [dot(p, right), -dot(p, up)];
  /** @param {Vec3} c @param {number} r @returns {Bounds} */
  const around = (c, r) => { const [x, y] = project(c); return [x - r, y - r, x + r, y + r]; };

  /**
   * Keeps the nearest depth `depthAt` gives each pixel inside `box`.
   * @param {Bounds} box
   * @param {(b: Vec3, u: number, v: number) => number} depthAt  the depth where the ray through
   *   page point (u, v), which passes through `b` at depth zero, meets the solid; NaN if it misses
   */
  const fill = (box, depthAt) => {
    const i0 = Math.max(0, Math.floor((box[0] - frame[0]) / px)), i1 = Math.min(width - 1, Math.floor((box[2] - frame[0]) / px));
    const j0 = Math.max(0, Math.floor((box[1] - frame[1]) / px)), j1 = Math.min(height - 1, Math.floor((box[3] - frame[1]) / px));
    for (let j = j0; j <= j1; j++) {
      const v = frame[1] + (j + 0.5) * px;
      for (let i = i0; i <= i1; i++) {
        const u = frame[0] + (i + 0.5) * px;
        const d = depthAt(sub(scale(right, u), scale(up, v)), u, v);
        if (d > out[j * width + i]) out[j * width + i] = d;
      }
    }
  };

  for (const solid of solids) {
    switch (solid.type) {
      case 'ellipsoid': {
        // In the ellipsoid's own space, scaled to a unit sphere.
        const axes = (solid.axes ?? axesOf(solid)).map((axis, i) => scale(axis, 1 / solid.r[i]));
        const way = axes.map(axis => dot(toward, axis));
        const ww = dot(way, way);
        fill(around(solid.c, Math.max(...solid.r)), b => {
          const o = axes.map(axis => dot(sub(b, solid.c), axis));
          const ow = dot(o, way), disc = ow * ow - ww * (dot(o, o) - 1);
          return disc < 0 ? NaN : (-ow + Math.sqrt(disc)) / ww;
        });
        break;
      }
      case 'cylinder': {
        const ah = unit(solid.axis), height = length(solid.axis);
        const r0 = solid.r0 ?? solid.r ?? 0, r1 = solid.r1 ?? solid.r ?? 0;
        const k = (r1 - r0) / height;
        const ta = dot(toward, ah), qd = sub(toward, scale(ah, ta));
        const box = [around(solid.c, Math.max(r0, r1)), around(add(solid.c, solid.axis), Math.max(r0, r1))]
          .reduce((a, c) => [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[2]), Math.max(a[3], c[3])]);
        fill(/** @type {Bounds} */ (box), b => {
          const w = sub(b, solid.c), t0 = dot(w, ah), q0 = sub(w, scale(ah, t0));
          // Where the ray is as far from the axis as the side: a quadratic in depth.
          const rr = r0 + k * t0, kk = k * ta;
          const A = dot(qd, qd) - kk * kk, B = 2 * (dot(q0, qd) - rr * kk), C = dot(q0, q0) - rr * rr;
          const sides = Math.abs(A) < 1e-12 ? [-C / B]
            : B * B - 4 * A * C < 0 ? [] : [1, -1].map(sign => (-B + sign * Math.sqrt(B * B - 4 * A * C)) / (2 * A));
          let best = NaN;
          for (const s of sides) {
            const t = t0 + ta * s;
            if (t >= -1e-6 && t <= height + 1e-6 && r0 + k * t >= 0 && !(s <= best)) best = s;
          }
          if (solid.sleeve || Math.abs(ta) < 1e-12) return best;
          for (const t of [0, height]) {
            const s = (t - t0) / ta;
            const q = add(q0, scale(qd, s));
            if (dot(q, q) <= (r0 + k * t) ** 2 && !(s <= best)) best = s;
          }
          return best;
        });
        break;
      }
      case 'box': {
        // In the box's own space, where it spans -1 to 1 along each edge.
        const axes = solid.e.map(e => scale(e, 1 / dot(e, e)));
        const reach = solid.e.reduce((sum, e) => sum + length(e), 0);
        fill(around(solid.c, reach), b => {
          let lo = -Infinity, hi = Infinity;
          for (const axis of axes) {
            const o = dot(sub(b, solid.c), axis), d = dot(toward, axis);
            if (Math.abs(d) < 1e-12) { if (Math.abs(o) > 1) return NaN; continue; }
            const s1 = (-1 - o) / d, s2 = (1 - o) / d;
            lo = Math.max(lo, Math.min(s1, s2));
            hi = Math.min(hi, Math.max(s1, s2));
          }
          return lo <= hi ? hi : NaN;
        });
        break;
      }
      case 'loop':
      case 'ring':
      case 'line': {
        const points = pointsOf(solid);
        const count = solid.type === 'line' ? points.length - 1 : points.length;
        const half = solid.width / 2;
        for (let n = 0; n < count; n++) {
          const p = points[n], q = points[(n + 1) % points.length];
          const [px0, py0] = project(p), [px1, py1] = project(q);
          const dp = dot(p, toward), dq = dot(q, toward);
          const dx = px1 - px0, dy = py1 - py0, span = dx * dx + dy * dy;
          /** @type {Bounds} */
          const box = [Math.min(px0, px1) - half, Math.min(py0, py1) - half, Math.max(px0, px1) + half, Math.max(py0, py1) + half];
          fill(box, (_, u, v) => {
            const t = span === 0 ? 0 : Math.max(0, Math.min(1, ((u - px0) * dx + (v - py0) * dy) / span));
            return Math.hypot(u - px0 - t * dx, v - py0 - t * dy) <= half ? dp + (dq - dp) * t : NaN;
          });
        }
        break;
      }
      case 'decal': {
        const n = unit(solid.normal), facing = dot(n, toward);
        if (facing <= 0.02) break;
        fill(around(solid.c, solid.r), b => {
          const s = dot(sub(solid.c, b), n) / facing;
          return length(sub(add(b, scale(toward, s)), solid.c)) <= solid.r ? s : NaN;
        });
        break;
      }
      case 'picture':
        break;
      case 'shell': {
        // Each face as two triangles, which are flat where the face itself may not be.
        for (const [a, b, c, d] of facesOf(solid)) {
          for (const corners of [[a, b, c], [a, c, d]]) {
            const n = cross(sub(corners[1], a), sub(corners[2], a)), slope = dot(n, toward);
            if (Math.abs(slope) < 1e-9) continue;
            const flat = corners.map(project), xs = flat.map(([x]) => x), ys = flat.map(([, y]) => y);
            fill([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], (p, u, v) => {
              // Inside where it is on the same side of all three edges.
              const sides = flat.map(([x0, y0], i) => {
                const [x1, y1] = flat[(i + 1) % 3];
                return (x1 - x0) * (v - y0) - (y1 - y0) * (u - x0);
              });
              return Math.min(...sides) < 0 && Math.max(...sides) > 0 ? NaN : dot(sub(a, p), n) / slope;
            });
          }
        }
        break;
      }
      case 'panel':
        throw new Error(`How near a ${solid.type} is cannot be told yet, so none can be worn by a duck.`);
      default:
        throw new Error(`Unknown solid "${/** @type {{ type: string }} */ (solid).type}".`);
    }
  }
  return out;
}

// ---------- shapes on the page ----------

/** The faces of a shell, each as its four corners. @param {Shell} shell @returns {Vec3[][]} */
function facesOf({ rings, open }) {
  return rings.slice(1).flatMap((ring, i) => {
    const below = rings[i], count = ring.length;
    return Array.from({ length: open ? count - 1 : count }, (_, j) => {
      const next = (j + 1) % count;
      return [below[j], below[next], ring[next], ring[j]];
    });
  });
}

/** In how many steps from dark to light the faces of a shell are shaded. */
const SHELL_TONES = 28;

/**
 * The faces of a shell, back to front, those of one tone that follow each other as one shape; each
 * a little past its edges, so that their tones meet. Drawn small that is not enough to keep what is
 * behind from shining through between them, so they lie on one shape of them all, in the tone most
 * of them have.
 * @param {{ depth: number, tone: string, d: string }[]} faces  all going round the same way on the page
 */
function facesSvg(faces) {
  /** @type {Map<string, number>} */
  const tones = new Map();
  for (const { tone } of faces) tones.set(tone, (tones.get(tone) ?? 0) + 1);
  const [most] = [...tones].sort((a, b) => b[1] - a[1])[0] ?? [];
  const ground = most ? `<path d="${faces.map(face => face.d).join('')}" fill="${most}"/>` : '';
  /** @type {{ tone: string, d: string }[]} */
  const shapes = [];
  for (const { tone, d } of [...faces].sort((a, b) => a.depth - b.depth)) {
    const last = shapes[shapes.length - 1];
    if (last?.tone === tone) last.d += d;
    else shapes.push({ tone, d });
  }
  return ground + shapes.map(({ tone, d }) => `<path d="${d}" fill="${tone}" stroke="${tone}" stroke-width="0.35"/>`).join('');
}

/** How a stroke ends: round, but square between dashes, or the round ends would close the gaps. @param {string} [dash] */
function endsOf(dash) {
  return dash ? ` stroke-dasharray="${dash}" stroke-linecap="butt"` : ' stroke-linecap="round"';
}

/**
 * A cord along a path: a darker edge, its colour, and a lighter crest towards the light, so it
 * reads as round; or one plain stroke when `flat`.
 * @param {Cord} cord @param {string} d
 */
function cordSvg(cord, d) {
  const ends = endsOf(cord.dash);
  const opacity = cord.opacity === undefined ? '' : ` opacity="${cord.opacity}"`;
  /** @param {string} colour @param {number} width @param {number} lift */
  const stroke = (colour, width, lift) =>
    `<path d="${d}"${lift ? ` transform="translate(0 ${r2(-lift)})"` : ''} fill="none" stroke="${colour}" stroke-width="${r2(width)}" stroke-linejoin="round"${ends}/>`;
  if (cord.flat) return `<g${opacity}>${stroke(cord.colour, cord.width, 0)}</g>`;
  const tone = toneOf({ base: cord.colour });
  return `<g${opacity}>${stroke(tone(0.2), cord.width, 0)}${stroke(cord.colour, cord.width * 0.68, cord.width * 0.1)}${stroke(tone(1), cord.width * 0.26, cord.width * 0.24)}</g>`;
}

/** @typedef {{ rx: number, ry: number, deg: number, root: [number, number, number, number] }} EllipseShape */

/** The ellipse that a 2×2 matrix, given by its columns, makes of the unit circle. @param {[number, number]} c1 @param {[number, number]} c2 */
function ellipseOf(c1, c2) {
  return ellipseOfShape(c1[0] ** 2 + c2[0] ** 2, c1[0] * c1[1] + c2[0] * c2[1], c1[1] ** 2 + c2[1] ** 2);
}

/**
 * The ellipse {x : xᵀ S⁻¹ x = 1} for S = [[a, b], [b, d]]: its radii, the turn of its first
 * axis, and S's symmetric square root, which maps the unit circle onto it.
 * @param {number} a @param {number} b @param {number} d @returns {EllipseShape}
 */
function ellipseOfShape(a, b, d) {
  const mean = (a + d) / 2, spread = Math.hypot((a - d) / 2, b);
  const big = mean + spread, small = Math.max(mean - spread, 1e-9);
  const angle = Math.abs(b) < 1e-12 ? (a >= d ? 0 : Math.PI / 2) : Math.atan2(big - a, b);
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const s1 = Math.sqrt(big), s2 = Math.sqrt(small);
  const off = (s1 - s2) * cos * sin;
  return { rx: s1, ry: s2, deg: angle * 180 / Math.PI, root: [s1 * cos * cos + s2 * sin * sin, off, off, s1 * sin * sin + s2 * cos * cos] };
}

/** @param {[number, number]} c @param {EllipseShape} shape @param {string} paint */
function ellipseSvg(c, shape, paint) {
  return `<ellipse cx="${r2(c[0])}" cy="${r2(c[1])}" rx="${r2(shape.rx)}" ry="${r2(shape.ry)}" transform="rotate(${r2(shape.deg)} ${r2(c[0])} ${r2(c[1])})" ${paint}/>`;
}

/** The corners of the upright box around an ellipse. @param {[number, number]} c @param {EllipseShape} shape @returns {[number, number][]} */
function extentOf(c, shape) {
  const t = shape.deg * Math.PI / 180;
  const hw = Math.hypot(shape.rx * Math.cos(t), shape.ry * Math.sin(t));
  const hh = Math.hypot(shape.rx * Math.sin(t), shape.ry * Math.cos(t));
  return [[c[0] - hw, c[1] - hh], [c[0] + hw, c[1] + hh]];
}

/** @param {[number, number, number, number]} m @returns {[number, number, number, number]} */
function invert([a, b, c, d]) {
  const det = a * d - b * c;
  return [d / det, -b / det, -c / det, a / det];
}

/** A 2×2 matrix (column-major, as SVG's matrix()) applied to a point. @param {[number, number, number, number]} m @param {[number, number]} p @returns {[number, number]} */
function apply(m, p) {
  return [m[0] * p[0] + m[2] * p[1], m[1] * p[0] + m[3] * p[1]];
}

/** @param {[number, number]} a @param {[number, number]} b @returns {[number, number]} */
const add2 = (a, b) => [a[0] + b[0], a[1] + b[1]];

/** @param {[number, number]} p @param {number} max @returns {[number, number]} */
function clampToDisc(p, max) {
  const size = Math.hypot(p[0], p[1]);
  return size > max ? [p[0] / size * max, p[1] / size * max] : p;
}

/** @param {Vec3} c @param {Vec3} u @param {Vec3} w @param {number} r @param {number} [count] */
function circle(c, u, w, r, count = 48) {
  return Array.from({ length: count }, (_, i) => {
    const t = i / count * 2 * Math.PI;
    return add(c, add(scale(u, r * Math.cos(t)), scale(w, r * Math.sin(t))));
  });
}

/** The convex outline around a set of points. @param {[number, number][]} points */
function hull(points) {
  const sorted = [...points].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  /** @param {[number, number]} o @param {[number, number]} a @param {[number, number]} b */
  const turnOf = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  /** @param {[number, number][]} list */
  const chain = list => {
    /** @type {[number, number][]} */
    const out = [];
    for (const p of list) {
      while (out.length >= 2 && turnOf(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return chain(sorted).concat(chain(sorted.reverse()));
}

/**
 * The stretches of a closed curve's points that are `chosen`, each in order from end to end,
 * as indices; a stretch may run past the end of the list and round to its start. A curve
 * chosen all round comes back as one stretch that closes on itself.
 * @param {boolean[]} chosen
 * @returns {number[][]}
 */
function runsOf(chosen) {
  const n = chosen.length;
  const start = chosen.indexOf(false);
  if (start < 0) return [[...chosen.keys(), 0]];
  /** @type {number[][]} */
  const runs = [];
  /** @type {number[]} */
  let run = [];
  for (let k = 1; k <= n; k++) {
    const i = (start + k) % n;
    if (chosen[i]) run.push(i);
    else if (run.length) { if (run.length > 1) runs.push(run); run = []; }
  }
  return runs;
}

/** @param {[number, number][]} points @param {boolean} [closed] */
function pathOf(points, closed = true) {
  return `M${points.map(p => `${r2(p[0])} ${r2(p[1])}`).join('L')}${closed ? 'Z' : ''}`;
}

/** The points a loop, ring or line is drawn through. @param {Loop | Ring | Line} solid */
function pointsOf(solid) {
  return solid.type === 'ring' ? circle(solid.c, ...planeOf(unit(solid.normal)), solid.r, 64) : solid.points;
}

/** @param {Ellipsoid} solid @returns {[Vec3, Vec3, Vec3]} */
function axesOf(solid) {
  /** @type {[Vec3, Vec3, Vec3]} */
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  return /** @type {[Vec3, Vec3, Vec3]} */ (axes.map(axis => turn(tilt(axis, solid.tilt ?? 0), solid.turn ?? 0)));
}

// ---------- colour ----------

/** @param {string} hex */
const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/** Blends two #rrggbb colours: `t` of the way from `a` to `b`. @param {string} a @param {string} b @param {number} t */
export function mix(a, b, t) {
  const from = channels(a), to = channels(b);
  return `#${from.map((x, i) => Math.round(x + (to[i] - x) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** A material's colour at a brightness from shadow (0) to full light (1). @param {Material} mat */
function toneOf(mat) {
  const dark = mat.dark ?? mix(mat.base, '#2B1B3A', 0.42);
  const light = mat.light ?? mix(mat.base, '#FFFFFF', 0.55);
  return (/** @type {number} */ b) => b <= 0.55 ? mix(dark, mat.base, b / 0.55) : mix(mat.base, light, (b - 0.55) / 0.45);
}

// ---------- numbers ----------

/** @param {number} x */
const r2 = x => Math.round(x * 100) / 100;

/** @param {string} s */
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
