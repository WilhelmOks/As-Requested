// The power of all sectors. Each is a net of its own: what is made in one goes to whoever lives and digs
// there, and what is left of that gets from the field the sector begins with straight to the factory. So
// whatever goes wrong in one sector, no other notices but the factory, and no power goes out to them.

import { balance, connected, spareAt } from './grid.js';

/** @typedef {import('./grid.js').User} User */
/** @typedef {import('./grid.js').Source} Source */
/** @typedef {import('./grid.js').Balance} Balance */

/**
 * The net of a sector.
 * @typedef {object} SectorNet
 * @property {string} home  the field the sector begins with; in the first, where the factory stands
 * @property {import('./grid.js').Line[]} lines
 * @property {Source[]} sources
 * @property {User[]} first  those served before all others, wherever these are: the towns, and at the factory what computes
 * @property {User[]} rest
 */

/**
 * What a sector does for the factory: the power it sends there, how much of it the factory would take,
 * and why it is not that much.
 * @typedef {{ sent: number, wanted: number, lack: import('./grid.js').Lack | null }} Delivery
 */

/** When each gets its power: whoever is served first, whoever is not, and what is only asked for. */
const FIRST = 0, REST = 1, WANTED = 2;

/** Everybody on a net, those served first before the rest. @param {SectorNet} net */
const usersOf = ({ first, rest }) => [...first.map(user => ({ ...user, turn: FIRST })), ...rest.map(user => ({ ...user, turn: REST }))];

/** @param {number[]} values */
const sum = values => values.reduce((all, one) => all + one, 0);

/**
 * What a sector could send the factory: all that is left once its own have theirs, but for what is
 * `promised` to those served first there, which go before the rest here.
 * @param {SectorNet} net @param {User[]} users @param {number} promised
 */
function offers({ home, lines, sources }, users, promised) {
  if (sources.length === 0) return [];
  const asking = promised > 0 ? [...users, { field: home, needs: promised, turn: FIRST }] : users;
  const served = asking.length > 0 ? balance({ lines, sources, users: asking }).served : [];
  return [...spareAt({ lines, sources, users }, served.slice(0, users.length), home)].map(([turn, gives]) => ({ turn, gives }));
}

/**
 * Shares out the power of all sectors.
 * @param {SectorNet[]} nets  the factory's first
 * @returns {{ balances: Balance[], deliveries: Delivery[] }}  of each net, with those served first at the
 *   head of its users, and of each but the factory's
 */
export function shareOut([factory, ...others]) {
  /**
   * What the factory takes of what the others can spare.
   * @param {User[]} users  the factory's @param {(net: SectorNet) => User[]} theirs @param {number[]} promised  to each of the others
   */
  const supply = (users, theirs, promised) => {
    const offered = others.flatMap((net, place) => offers(net, theirs(net), promised[place])
      .map(({ turn, gives }) => ({ place, source: { field: factory.home, turn, gives } })));
    const found = balance({ lines: factory.lines, sources: [...factory.sources, ...offered.map(({ source }) => source)], users });
    const taken = found.made.splice(factory.sources.length);
    return { found, sent: others.map((_, place) => sum(taken.filter((_, i) => offered[i].place === place))) };
  };

  const none = others.map(() => 0);
  const isLater = [factory, ...others].some(({ rest }) => rest.length > 0);
  const { sent: promised } = isLater && others.length > 0 && factory.first.length > 0 ? supply(factory.first, net => net.first, none) : { sent: none };
  const users = usersOf(factory);
  const { found, sent } = supply(users, usersOf, promised);
  // More would help whoever is short of what there is, and everybody where it arrives.
  const reached = connected(factory.lines, factory.home);
  const missing = sum(users.map(({ field, needs }, i) => (
    found.short[i] && (field === factory.home || (found.short[i] === 'power' && reached.includes(field))) ? needs * (1 - found.served[i]) : 0)));

  const settled = others.map(({ home, lines, sources, first, rest }, place) => {
    const own = usersOf({ home, lines, sources, first, rest }), isAsked = missing > 0 && sources.length > 0;
    const { served, short, ...found } = balance({ lines, sources, users: [...own,
      ...(sent[place] > 0 ? [{ field: home, needs: sent[place], turn: FIRST }] : []),
      ...(isAsked ? [{ field: home, needs: missing, turn: WANTED }] : [])] });
    return {
      balance: { ...found, served: served.slice(0, own.length), short: short.slice(0, own.length) },
      delivery: { sent: sent[place], wanted: sent[place] + missing, lack: isAsked ? short[short.length - 1] : null },
    };
  });
  return { balances: [found, ...settled.map(({ balance }) => balance)], deliveries: settled.map(({ delivery }) => delivery) };
}
