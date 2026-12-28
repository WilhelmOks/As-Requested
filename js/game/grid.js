// How power spreads over a net of lines that each carry only so much. It takes the best way there is
// by itself, and what cannot be supplied in full is shared fairly: nobody goes short while another
// behind the same lack gets a larger share of what it needs.

const NOTHING = 1e-9;

/**
 * @typedef {{ a: string, b: string, carries: number }} Line  between two neighbouring fields
 * @typedef {{ field: string, gives: number, turn?: number }} Source  the most power it makes; one of a later turn makes only what those before it cannot
 * @typedef {{ field: string, needs: number, turn?: number }} User  the power it needs, which has to be more than none; one of a later turn gets only what those before it leave
 * @typedef {{ lines: Line[], sources: Source[], users: User[] }} Net  any number of sources and users on a field
 */

/**
 * What the net does.
 * @typedef {object} Balance
 * @property {number[]} served  the share of what it needs that each user gets
 * @property {number[]} made  the power each source makes
 * @property {number[]} loads  the power in each line, below zero where it runs from b to a
 * @property {Set<number>} tight  the full lines, by their place, that would bring a user more if they
 *   were thicker
 * @property {(Lack | null)[]} short  why each user gets less than it needs; null for one that does not
 */

/**
 * Why there is too little power somewhere: full lines on the way, too little of it made, or no source
 * that place is connected to.
 * @typedef {'line' | 'power' | 'apart'} Lack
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
    const cost = Array(this.from.length), by = Array(this.from.length), isQueued = Array(this.from.length).fill(false);
    for (;;) {
      cost.fill(Infinity);
      cost[this.source] = 0;
      // Only from where a cheaper way has been found is there anything new to find.
      const queue = [this.source];
      for (const node of queue) {
        isQueued[node] = false;
        for (const at of this.from[node]) {
          const arc = this.arcs[at];
          if (arc.room <= NOTHING || cost[node] + arc.cost >= cost[arc.to] - NOTHING) continue;
          cost[arc.to] = cost[node] + arc.cost;
          by[arc.to] = at;
          if (isQueued[arc.to]) continue;
          isQueued[arc.to] = true;
          queue.push(arc.to);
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
 * Sends the users the power asked for, as far as it goes.
 * @param {Net} net @param {(user: User) => number} asked
 */
function send({ lines, sources, users }, asked) {
  const fields = [...new Set([...[...sources, ...users].map(({ field }) => field), ...lines.flatMap(({ a, b }) => [a, b])])];
  const pipes = new Pipes(fields);
  const at = (/** @type {string} */ field) => /** @type {number} */ (pipes.place.get(field));
  // More than any detour takes, so that even the longest way comes before a source of a later turn.
  const wait = 2 * lines.length + 1;
  const outs = sources.map(({ field, gives, turn = 0 }) => pipes.add(pipes.source, at(field), gives, turn * wait));
  // Every line costs its way, so the power takes the shortest and never goes round in circles.
  const ways = lines.map(({ a, b, carries }) => [pipes.add(at(a), at(b), carries, 1), pipes.add(at(b), at(a), carries, 1)]);
  let wanted = 0;
  for (const user of users) {
    wanted += asked(user);
    pipes.add(at(user.field), pipes.sink, asked(user));
  }
  const sent = pipes.fill();
  return { pipes, at, enough: sent > wanted - 1e-6, sent, outs, ways };
}

/** @param {User} user */
const turnOf = ({ turn = 0 }) => turn;

/** @param {Net} net @returns {Balance} */
export function balance(net) {
  const { lines, sources, users } = net;
  /** The share of what it needs that each user gets, once that is settled. @type {Map<User, number>} */
  const settled = new Map();

  for (;;) {
    const left = users.filter(user => !settled.has(user));
    if (left.length === 0) break;
    // All users whose turn it is and who are not settled yet get the same share. Where that is too much,
    // the places no more power gets to are held up by something, and the share comes down to what that
    // lets through.
    const turn = Math.min(...left.map(turnOf));
    const asking = left.filter(user => turnOf(user) === turn);
    let share = 1;
    let heldUp = asking;
    for (;;) {
      const { pipes, at, enough } = send(net, user => (settled.get(user) ?? (asking.includes(user) ? share : 0)) * user.needs);
      if (enough) break;
      const reach = pipes.reachable();
      const cutOff = (/** @type {string} */ field) => !reach.has(at(field));
      const through = lines.reduce((sum, { a, b, carries }) => sum + (cutOff(a) !== cutOff(b) ? carries : 0), 0)
        + sources.reduce((sum, { field, gives }) => sum + (cutOff(field) ? gives : 0), 0);
      const behind = users.filter(user => cutOff(user.field));
      const taken = behind.reduce((sum, user) => sum + (settled.get(user) ?? 0) * user.needs, 0);
      heldUp = behind.filter(user => asking.includes(user));
      if (heldUp.length === 0) throw new Error('Users already settled no longer get the power they were given.');
      share = Math.max(0, (through - taken) / heldUp.reduce((sum, user) => sum + user.needs, 0));
    }
    for (const user of heldUp) settled.set(user, share);
  }

  const shareOf = (/** @type {User} */ user) => /** @type {number} */ (settled.get(user));
  const sent = send(net, user => shareOf(user) * user.needs);
  const { pipes, outs, ways } = sent;
  const isLacking = (/** @type {User} */ user) => shareOf(user) < 1 - 1e-6;
  /** @type {Set<number>} */
  const tight = new Set();
  /** The users that more would get to by thicker lines. @type {Set<User>} */
  const heldByLines = new Set();
  const last = Math.max(...users.map(turnOf));
  for (const turn of new Set(users.map(turnOf))) {
    const lacking = users.filter(user => isLacking(user) && turnOf(user) === turn);
    if (lacking.length === 0) continue;
    // Those of an earlier turn would have what the later ones get, if only it came through to them.
    const { pipes, at, ways } = turn < last ? send(net, user => (turnOf(user) <= turn ? shareOf(user) * user.needs : 0)) : sent;
    const found = pipes.widening(new Map(ways.flatMap((way, i) => way.map(arc => [arc, i]))), lacking.map(user => at(user.field)));
    for (const line of found.tight) tight.add(line);
    for (const user of lacking) if (found.reached.has(at(user.field))) heldByLines.add(user);
  }
  const through = (/** @type {number} */ at) => pipes.arcs[at ^ 1].room;
  return {
    served: users.map(shareOf),
    made: outs.map(through),
    loads: ways.map(([there, back]) => through(there) - through(back)),
    tight,
    short: users.map(user => (!isLacking(user) ? null : heldByLines.has(user) ? 'line'
      : connected(lines, user.field).some(field => sources.some(source => source.field === field)) ? 'power' : 'apart')),
  };
}

/**
 * The power that could still get to a field once all users have what they get, by the turn of the sources it would come from.
 * @param {Net} net @param {number[]} served  the share of what it needs that each user gets @param {string} field
 * @returns {Map<number, number>}
 */
export function spareAt(net, served, field) {
  /** @type {Map<number, number>} */
  const spare = new Map();
  if (net.sources.length === 0) return spare;
  const { pipes, at, outs } = send(net, user => served[net.users.indexOf(user)] * user.needs);
  if (at(field) === undefined) return spare; // no line leads there, and nothing stands on it
  const left = outs.map(out => pipes.arcs[out].room);
  // What has got to a user stays there. Could it be taken back, sending the same power round and round
  // would seem to get cheaper with every turn.
  for (const back of pipes.from[pipes.sink]) pipes.arcs[back].room = 0;
  pipes.add(at(field), pipes.sink, Infinity);
  pipes.fill();
  outs.forEach((out, i) => {
    const more = left[i] - pipes.arcs[out].room, { turn = 0 } = net.sources[i];
    if (more > NOTHING) spare.set(turn, (spare.get(turn) ?? 0) + more);
  });
  return spare;
}

/** Every field the lines connect a field to, itself among them. @param {Line[]} lines @param {string} field */
export function connected(lines, field) {
  const seen = new Set([field]);
  for (const at of seen) for (const { a, b } of lines) {
    if (a === at) seen.add(b);
    if (b === at) seen.add(a);
  }
  return [...seen];
}
