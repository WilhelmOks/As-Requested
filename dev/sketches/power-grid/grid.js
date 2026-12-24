// How power spreads over a net of lines that each carry only so much. It takes the best way there is
// by itself, and what cannot be supplied in full is shared fairly: no mine goes short while another
// behind the same lack gets a larger share of what it needs.

/** Power one cable carries. */
export const CABLE = 3;
/** Cables one line can have side by side. */
export const MOST_CABLES = 2;
/** Power one plant makes at most. */
export const PLANT = 8;

const NOTHING = 1e-9;

/**
 * @typedef {{ a: string, b: string, cables: number }} Line  between two neighbouring fields
 * @typedef {{ field: string, needs: number }} Mine
 * @typedef {{ lines: Line[], plants: string[], mines: Mine[] }} Net
 */

/**
 * What the net does.
 * @typedef {object} Balance
 * @property {Map<string, number>} served  the power each mine gets, by its field
 * @property {Map<string, number>} made  the power each plant makes, by its field
 * @property {number[]} loads  the power in each line, below zero where it runs from b to a
 * @property {Set<number>} tight  the full lines, by their place, that would bring a mine more if they
 *   were thicker
 * @property {Map<string, 'line' | 'plants' | 'apart'>} short  why a mine gets less than it needs:
 *   full lines on the way, too little power made, or no plant it is connected to
 */

/** A graph power is sent through from a source to a sink. */
class Pipes {
  /** @param {string[]} fields */
  constructor(fields) {
    this.place = new Map(fields.map((field, i) => [field, i]));
    this.source = fields.length;
    this.sink = fields.length + 1;
    /** Arcs in pairs, each beside the one that takes it back. @type {{ to: number, room: number, cost: number }[]} */
    this.arcs = [];
    /** @type {number[][]} */
    this.from = Array.from({ length: fields.length + 2 }, () => []);
  }

  /** @param {number} a @param {number} b @param {number} room @param {number} [cost] */
  add(a, b, room, cost = 0) {
    this.from[a].push(this.arcs.length);
    this.from[b].push(this.arcs.length + 1);
    this.arcs.push({ to: b, room, cost }, { to: a, room: 0, cost: -cost });
    return this.arcs.length - 2;
  }

  /** Sends as much as goes through, always the cheapest way left, and says how much that was. */
  fill() {
    let sent = 0;
    for (;;) {
      const cost = Array(this.from.length).fill(Infinity);
      const by = Array(this.from.length).fill(-1);
      cost[this.source] = 0;
      for (let changed = true; changed;) {
        changed = false;
        for (let node = 0; node < this.from.length; node++) {
          if (cost[node] === Infinity) continue;
          for (const at of this.from[node]) {
            const arc = this.arcs[at];
            if (arc.room > NOTHING && cost[node] + arc.cost < cost[arc.to] - NOTHING) {
              cost[arc.to] = cost[node] + arc.cost;
              by[arc.to] = at;
              changed = true;
            }
          }
        }
      }
      if (cost[this.sink] === Infinity) return sent;
      let most = Infinity;
      for (let node = this.sink; node !== this.source; node = this.arcs[by[node] ^ 1].to) most = Math.min(most, this.arcs[by[node]].room);
      for (let node = this.sink; node !== this.source; node = this.arcs[by[node] ^ 1].to) {
        this.arcs[by[node]].room -= most;
        this.arcs[by[node] ^ 1].room += most;
      }
      sent += most;
    }
  }

  /**
   * Which full lines it would take the fewest of to be thicker for more power to get to some nodes,
   * and which of those nodes it could get to so.
   * @param {Map<number, number>} lineOf  which line each arc of one belongs to @param {number[]} nodes
   */
  widening(lineOf, nodes) {
    const isOpen = (/** @type {number} */ arc) => this.arcs[arc].room > NOTHING;
    const toll = (/** @type {number} */ arc) => (isOpen(arc) ? 0 : lineOf.has(arc) ? 1 : Infinity);
    const far = Array(this.from.length).fill(Infinity);
    far[this.source] = 0;
    const queue = [this.source];
    for (const node of queue) for (const arc of this.from[node]) {
      const { to } = this.arcs[arc];
      if (to === this.sink || far[node] + toll(arc) >= far[to]) continue;
      far[to] = far[node] + toll(arc);
      queue.push(to);
    }
    const tight = new Set();
    const reached = new Set(nodes.filter(node => far[node] < Infinity));
    // Back along every way that takes as few.
    for (const node of new Set(reached)) this.back(node, far, toll, lineOf, tight, new Set());
    return { tight, reached };
  }

  /**
   * @param {number} node @param {number[]} far @param {(arc: number) => number} toll
   * @param {Map<number, number>} lineOf @param {Set<number>} tight @param {Set<number>} seen
   */
  back(node, far, toll, lineOf, tight, seen) {
    if (seen.has(node)) return;
    seen.add(node);
    for (const away of this.from[node]) {
      const arc = away ^ 1; // the one that comes in
      const before = this.arcs[away].to;
      if (before === this.sink || far[before] === Infinity || far[before] + toll(arc) !== far[node]) continue;
      if (toll(arc) === 1) tight.add(/** @type {number} */ (lineOf.get(arc)));
      this.back(before, far, toll, lineOf, tight, seen);
    }
  }

  /** Every node more power could still be sent to. */
  reachable() {
    const seen = new Set([this.source]);
    for (const node of seen) for (const at of this.from[node]) if (this.arcs[at].room > NOTHING) seen.add(this.arcs[at].to);
    return seen;
  }
}

/**
 * Sends the mines the power asked for, as far as it goes.
 * @param {Net} net @param {(mine: Mine) => number} asked
 */
function send({ lines, plants, mines }, asked) {
  const fields = [...new Set([...plants, ...mines.map(m => m.field), ...lines.flatMap(({ a, b }) => [a, b])])];
  const pipes = new Pipes(fields);
  const at = (/** @type {string} */ field) => /** @type {number} */ (pipes.place.get(field));
  const outs = plants.map(field => pipes.add(pipes.source, at(field), PLANT));
  // Every line costs its way, so the power takes the shortest and never goes round in circles.
  const ways = lines.map(({ a, b, cables }) => [pipes.add(at(a), at(b), cables * CABLE, 1), pipes.add(at(b), at(a), cables * CABLE, 1)]);
  let wanted = 0;
  for (const mine of mines) {
    wanted += asked(mine);
    pipes.add(at(mine.field), pipes.sink, asked(mine));
  }
  const sent = pipes.fill();
  return { pipes, at, enough: sent > wanted - 1e-6, sent, outs, ways };
}

/** @param {Net} net @returns {Balance} */
export function balance(net) {
  const { lines, plants, mines } = net;
  /** The share of what it needs that each mine gets, once that is settled. @type {Map<Mine, number>} */
  const settled = new Map();

  while (settled.size < mines.length) {
    // All mines not settled yet get the same share. Where that is too much, the places no more power
    // gets to are held up by something, and the share comes down to what that lets through.
    let share = 1;
    let heldUp = mines.filter(mine => !settled.has(mine));
    for (;;) {
      const { pipes, at, enough } = send(net, mine => (settled.get(mine) ?? share) * mine.needs);
      if (enough) break;
      const reach = pipes.reachable();
      const cutOff = (/** @type {string} */ field) => !reach.has(at(field));
      const through = lines.reduce((sum, { a, b, cables }) => sum + (cutOff(a) !== cutOff(b) ? cables * CABLE : 0), 0)
        + plants.filter(cutOff).length * PLANT;
      const behind = mines.filter(mine => cutOff(mine.field));
      const taken = behind.reduce((sum, mine) => sum + (settled.get(mine) ?? 0) * mine.needs, 0);
      heldUp = behind.filter(mine => !settled.has(mine));
      if (heldUp.length === 0) throw new Error('Mines already settled no longer get the power they were given.');
      share = Math.max(0, (through - taken) / heldUp.reduce((sum, mine) => sum + mine.needs, 0));
    }
    for (const mine of heldUp) settled.set(mine, share);
  }

  const { pipes, at, outs, ways } = send(net, mine => /** @type {number} */ (settled.get(mine)) * mine.needs);
  const lacking = mines.filter(mine => /** @type {number} */ (settled.get(mine)) < 1 - 1e-6);
  const full = new Map(ways.flatMap((way, i) => way.map(arc => [arc, i])));
  const { tight, reached } = pipes.widening(full, lacking.map(mine => at(mine.field)));
  const through = (/** @type {number} */ at) => pipes.arcs[at ^ 1].room;
  return {
    served: new Map(mines.map(mine => [mine.field, /** @type {number} */ (settled.get(mine)) * mine.needs])),
    made: new Map(plants.map((field, i) => [field, through(outs[i])])),
    loads: ways.map(([there, back]) => through(there) - through(back)),
    tight,
    short: new Map(lacking.map(mine => [mine.field, reached.has(at(mine.field)) ? 'line'
      : connected(lines, mine.field).some(field => plants.includes(field)) ? 'plants' : 'apart'])),
  };
}

/** Every field the lines connect a field to, itself among them. @param {Line[]} lines @param {string} field */
function connected(lines, field) {
  const seen = new Set([field]);
  for (const at of seen) for (const { a, b } of lines) {
    if (a === at) seen.add(b);
    if (b === at) seen.add(a);
  }
  return [...seen];
}
