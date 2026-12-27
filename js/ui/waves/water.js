// The picture of the sea and the sky, worked out for every pixel by the graphics card: the surface
// from the duck's lane back to the horizon, and before the lane a cut through the water, whose edge
// shows the wave the duck rides.

import { cloudStrip, isleStrip } from './sky.js';

/** @typedef {import('./camera.js').Camera} Camera */
/** @typedef {import('./colours.js').Colours} Colours */
/** @typedef {import('../../game/waves/sea.js').Sea} Sea */
/**
 * @typedef {object} Scene
 * @property {Camera} camera
 * @property {Sea} sea
 * @property {Colours} colours
 * @property {number} gloom
 * @property {number} night  one by night, zero by day
 * @property {number} time
 * @property {{ x: number, y: number }} duck
 */

/** The highest the swell of the open sea gets, in a storm too. */
const SWELL = 3.4;
/** Points along the lane the heights of the waves are handed over at. */
const POINTS = 2048;
/** Where the sun or moon stands, as shares of the stage's width and of the sky's height, and how large it is, as a share of the smaller side. */
const LAMP = [.72, .3], LAMP_SIZE = .055;
/** How far off the clouds and the islands are, in units of the sea. */
const CLOUDS_OFF = 800, ISLES_OFF = 3000;
/** How long the strips of the sky are, in heights of the sky. */
const STRIP = 7;

const VERTEX = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float fine, horizon, focal, dist, eye, cameraX, scale, wavesFrom, wavesLong, time, gloom, night, lampSize, highest, cloudsAt, islesAt, strip;
uniform vec2 lamp, duck;
uniform vec3 top, low, light, cloud, isle, deep, water, lit, glow, foam, ground;
uniform sampler2D waves, clouds, isles;
out vec4 colour;

// Between these depths the waves the duck rides give way to a swell of the open sea; they lean along with their depth.
const float RIDDEN = 4., OPEN = 34., LEANS = .42;
// No trough is lower than the one, and no swell higher than the other.
const float LOWEST = -3.6, SWELL = ${SWELL.toFixed(1)};
const float FARTHEST = 6000.;
// How finely the water is searched for along a ray: too coarsely, and the far side of a crest frays.
const int NEAR_STEPS = 34, FAR_STEPS = 16;

float rough(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  #define H(c) fract(sin(dot(mod(c, 289.), vec2(127.1, 311.7))) * 43758.5453)
  return mix(mix(H(i), H(i + vec2(1, 0)), f.x), mix(H(i + vec2(0, 1)), H(i + vec2(1, 1)), f.x), f.y);
}

// How high the water stands and how steeply it rises along the lane, handed over for the picture.
// Places along the lane are counted from the camera, which keeps them exact however far the duck has come.
vec2 ridden(float x) { return texture(waves, vec2((x - wavesFrom) / wavesLong, .5)).rg; }

// Height, and how steeply it rises along the lane and away from it.
vec3 surface(vec2 p) {
  float open = smoothstep(RIDDEN, OPEN, p.y);
  vec3 near = vec3(0);
  if (open < 1.) { vec2 w = ridden(p.x + p.y * LEANS); near = vec3(w, w.y * LEANS) * (1. - open); }
  if (open == 0.) return near;
  // Bent a little, or the two would cross to an even net; and calmer the farther off, where they would only flicker.
  float x = p.x + cameraX, bend = 1.7 * sin(x * .037 + p.y * .021) + 1.1 * sin(p.y * .047 - x * .019);
  float a = x * .24 + p.y * .13 + bend + time * .7, b = x * .11 - p.y * .23 - bend + time * .5;
  vec3 far = (1. + gloom) / (1. + p.y * p.y / 40000.) * vec3(.9 * sin(a) + .6 * sin(b), .216 * cos(a) + .066 * cos(b), .117 * cos(a) - .138 * cos(b));
  return near + far * open;
}

vec3 sky(vec2 at) {
  float up = clamp(at.y / horizon, 0., 1.);
  vec3 c = up < .62 ? mix(top, mix(top, low, .62), up / .62) : mix(mix(top, low, .62), low, (up - .62) / .38);
  if (night > 0.) {
    vec2 cell = at / 26., id = floor(cell);
    float luck = rough(id * 7.31 + .5), r = length(fract(cell) - .25 - .5 * vec2(rough(id + 9.5), rough(id + 41.5))) * 26.;
    c += night * step(.62, luck) * (1. - gloom * .9) * (1. - up) * smoothstep(1.7 * luck, .3, r) * (.6 + .4 * sin(time * 1.4 + luck * 90.));
  }
  vec2 off = (at - lamp) / lampSize; float r = length(off), seen = 1. - gloom * .75;
  c = mix(c, light, seen * (.5 * exp(-r * .55) + .22 * exp(-r * .2)) * mix(1., .6, night));
  vec3 face = mix(mix(vec3(1), vec3(1., .9, .58), smoothstep(0., 1.1, length(off + .3))), vec3(.88, .91, .98), night);
  if (night > 0.) {
    #define DARK(p, s) face -= .11 * smoothstep(s, s - .06, length(off - p));
    DARK(vec2(.3, -.2), .22) DARK(vec2(-.25, .3), .28) DARK(vec2(.35, .42), .14) DARK(vec2(-.4, -.25), .13)
  }
  c = mix(c, face, seen * smoothstep(1., 1. - 2. / lampSize, r));
  vec2 on = vec2(at.x / (horizon * strip), up);
  vec4 puff = texture(clouds, vec2(on.x + cloudsAt, on.y));
  if (puff.a > 0.) c = mix(c, mix(mix(cloud, top, .45), cloud, puff.r / max(puff.a, .001)), puff.a * .94);
  vec4 land = texture(isles, vec2(on.x + islesAt, on.y));
  return mix(c, mix(low, isle, .35 + .45 * land.r), land.a);
}

// How far off a ray meets the water between two depths, counted from the camera; less than nothing where it does not.
float march(float across, float down, float from, float to, int steps) {
  if (to <= from) return -1.;
  float q = dist + from, was = q, grows = pow((dist + to) / q, 1. / float(steps));
  for (int i = 0; i < steps; i++) {
    was = q; q *= grows;
    if (surface(vec2(across * q, q - dist)).x > eye - down * q) {
      float a = was, b = q;
      for (int k = 0; k < 6; k++) { float m = .5 * (a + b); if (surface(vec2(across * m, m - dist)).x > eye - down * m) b = m; else a = m; }
      return b;
    }
  }
  return -1.;
}

vec3 open(vec2 at, float across, float down) {
  // Only where the ray is neither over every wave nor under every trough can it meet the water.
  float q = -1.;
  if (down > 1e-5) {
    float under = min((eye - LOWEST) / down - dist, FARTHEST);
    q = march(across, down, max(0., (eye - highest) / down - dist), min(under, OPEN), NEAR_STEPS);
    if (q < 0.) q = march(across, down, max(OPEN, (eye - SWELL) / down - dist), under, FAR_STEPS);
    if (q < 0.) q = dist + under;
  } else if (eye < highest) q = march(across, down, 0., down < -1e-5 ? min((eye - highest) / down - dist, OPEN) : OPEN, NEAR_STEPS);
  if (q < 0.) return sky(at);
  vec2 p = vec2(across * q, q - dist);
  vec3 s = surface(p);
  vec2 under = (p - vec2(duck.x, .9)) / vec2(1.35, 1.05);
  p.x += cameraX;
  float haze = 1. - exp(-p.y / 210.), calm = 1. / (1. + p.y * .05);
  // Little waves on the large ones, too small to change where the surface is seen.
  float a = p.x * 1.9 + p.y * .7 + time * 1.9, b = p.x * .8 - p.y * 1.7 + time * 1.5, c = p.x * 3.4 + p.y * 2.6 - time * 2.4;
  vec2 little = calm * (.085 * cos(a) * vec2(1., .4) + .1 * cos(b) * vec2(.45, -.9) + .05 * cos(c) * vec2(.8, .6) + .16 * (rough(p * vec2(.9, .6) + time * .3) - .5));
  vec3 n = normalize(vec3(-s.y - little.x, 1., -s.z - little.y)), v = normalize(vec3(-across, down, -1.));
  float facing = clamp(dot(n, vec3(.46, .74, -.3)), 0., 1.);
  vec3 col = facing < .62 ? mix(deep, water, facing / .62) : mix(water, lit, (facing - .62) / .38);
  col = mix(col, glow, .5 * smoothstep(.5, 8., s.x) * (1. - haze));
  vec3 back = reflect(-v, n);
  col = mix(col, mix(low, top, clamp(back.y * 1.5, 0., 1.)), .62 * pow(1. - clamp(dot(n, v), 0., 1.), 3.));
  vec3 sun = normalize(vec3((lamp.x - size.x * .5) / focal, (horizon - lamp.y) / focal, 1.));
  col += light * (.9 * pow(clamp(dot(back, sun), 0., 1.), 60.) + .5 * pow(clamp(dot(back, sun), 0., 1.), 500.)) * (1. - gloom * .8) * mix(1., .55, night);
  // White water on high crests.
  float much = smoothstep(3.4, 7.5, s.x) * smoothstep(1., .25, abs(s.y)) * (1. - smoothstep(RIDDEN, OPEN, p.y));
  col = mix(col, foam, .85 * smoothstep(1.02 - much * .62, 1.2 - much * .62, .55 * rough(p * vec2(2.1, 1.3)) + .5 * rough(p * vec2(5.3, 3.1) + 7.)));
  // The duck's shadow shows where it is while it flies.
  col *= 1. - .6 * exp(-dot(under, under) * 1.2) / (1. + duck.y * .05);
  return mix(col, low, haze * .85);
}

vec3 cut(vec2 at, float x, float under, float slope) {
  float d = under / sqrt(1. + slope * slope);
  vec3 c = mix(glow, water, 1. - exp(-d * .75));
  c = mix(c, deep, 1. - exp(-d * .19));
  float bands = rough(vec2(x * .33 + time * .5, d * 1.5 - time * .12)) * .6 + rough(vec2(x * .8 + time * .8, d * 3.1)) * .4;
  c += lit * .3 * smoothstep(.56, .86, bands) * exp(-d * .3);
  return mix(c, ground, smoothstep(.72, 1.05, at.y / size.y) * .75);
}

void main() {
  vec2 at = vec2(gl_FragCoord.x, size.y * fine - gl_FragCoord.y) / fine;
  float across = (at.x - size.x * .5) / focal, down = (at.y - horizon) / focal, x = across * dist;
  vec2 edge = ridden(x);
  x += cameraX;
  float under = edge.x - (eye - down * dist), pixels = under * scale / sqrt(1. + edge.y * edge.y);
  vec3 c = under > 0. ? cut(at, x, under, edge.y) : open(at, across, down);
  float much = smoothstep(3.4, 7., edge.x) * smoothstep(1.1, .3, abs(edge.y));
  float thick = 1.3 + scale * much * .34 * rough(vec2(x * 2.3, 3.)) + scale * much * .2 * rough(vec2(x * 6.1, 9.));
  c = mix(c, foam, .93 * smoothstep(-1.6 - thick * .35, -.6 - thick * .35, pixels) * (1. - smoothstep(thick, thick + 1.2, pixels)));
  colour = vec4(c, 1.);
}`;

/** What a canvas is drawn on with the graphics card; null where the browser cannot. @param {HTMLCanvasElement} canvas */
export const cardOf = canvas => canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });

export class Picture {
  /** @param {HTMLCanvasElement} canvas @param {WebGL2RenderingContext} g  its own @param {() => void} onBack  called once the card can draw again after it had dropped everything */
  constructor(canvas, g, onBack) {
    this.canvas = canvas;
    this.g = g;
    this.heights = new Float32Array(POINTS * 2);
    this.prepare();
    // The card may drop everything, for instance while a phone sleeps; it says when it is back.
    canvas.addEventListener('webglcontextlost', event => event.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { this.prepare(); onBack(); });
  }

  prepare() {
    const { g } = this, program = g.createProgram();
    for (const [type, source] of /** @type {const} */ ([[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, FRAGMENT]])) {
      const shader = /** @type {WebGLShader} */ (g.createShader(type));
      g.shaderSource(shader, source); g.compileShader(shader); g.attachShader(program, shader);
      if (!g.getShaderParameter(shader, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(`The sea cannot be drawn: ${g.getShaderInfoLog(shader)}`);
    }
    g.linkProgram(program);
    if (!g.getProgramParameter(program, g.LINK_STATUS) && !g.isContextLost()) throw new Error(`The sea cannot be drawn: ${g.getProgramInfoLog(program)}`);
    g.useProgram(program);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const corner = g.getAttribLocation(program, 'corner');
    g.enableVertexAttribArray(corner); g.vertexAttribPointer(corner, 2, g.FLOAT, false, 0, 0);
    /** @type {Map<string, WebGLUniformLocation | null>} */
    this.places = new Map();
    this.program = program;
    this.texture(0, 'waves', g.CLAMP_TO_EDGE);
    for (const [unit, name, strip] of /** @type {const} */ ([[1, 'clouds', cloudStrip()], [2, 'isles', isleStrip()]])) {
      this.texture(unit, name, g.REPEAT);
      g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, strip);
    }
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }

  /** Lets go of the graphics card, which has room for only so many. */
  close() {
    this.g.getExtension('WEBGL_lose_context')?.loseContext();
  }

  /** @param {number} unit @param {string} name @param {number} wraps */
  texture(unit, name, wraps) {
    const { g } = this;
    g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, g.createTexture());
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, wraps); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    g.uniform1i(this.place(name), unit);
  }

  /** @param {string} name */
  place(name) {
    let place = this.places.get(name);
    if (place === undefined) { place = this.g.getUniformLocation(this.program, name); this.places.set(name, place); }
    return place;
  }

  /** @param {Scene} scene */
  draw({ camera, sea, colours, gloom, night, time, duck }) {
    const { g, canvas, heights } = this;
    if (g.isContextLost()) return;
    const { width, height, scale, distance, focal, horizon } = camera;
    const reach = width / 2 / focal * (distance + 34) + 4, long = reach * 2 + 18, start = camera.x - reach;
    let highest = SWELL;
    for (let i = 0; i < POINTS; i++) {
      const x = start + (i + .5) / POINTS * long, high = sea.height(x);
      highest = Math.max(highest, high);
      heights[i * 2] = high; heights[i * 2 + 1] = sea.slope(x);
    }
    g.viewport(0, 0, canvas.width, canvas.height);
    g.activeTexture(g.TEXTURE0);
    g.texImage2D(g.TEXTURE_2D, 0, g.RG16F, POINTS, 1, 0, g.RG, g.FLOAT, heights);
    const strip = horizon * STRIP;
    const numbers = {
      fine: canvas.width / width, horizon, focal, dist: distance, eye: camera.eye, cameraX: camera.x, scale, wavesFrom: -reach, wavesLong: long,
      highest, time: time % 3600, gloom, night, lampSize: Math.min(width, height) * LAMP_SIZE, strip: STRIP,
      cloudsAt: camera.x * focal / CLOUDS_OFF / strip % 1, islesAt: camera.x * focal / ISLES_OFF / strip % 1,
    };
    for (const [name, value] of Object.entries(numbers)) g.uniform1f(this.place(name), value);
    g.uniform2f(this.place('size'), width, height);
    g.uniform2f(this.place('lamp'), width * LAMP[0], horizon * LAMP[1]);
    g.uniform2f(this.place('duck'), duck.x - camera.x, Math.max(0, duck.y - sea.height(duck.x)));
    for (const [name, [r, green, b]] of Object.entries(colours)) g.uniform3f(this.place(name), r / 255, green / 255, b / 255);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
