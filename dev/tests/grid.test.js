import { test } from 'node:test';
import assert from 'node:assert/strict';

import { balance, spareAt } from '../js/game/grid.js';
import { chanceOf } from '../js/game/chance.js';

const near = (have, want, what) => assert.ok(Math.abs(have - want) < 1e-6, `${what}: ${have}, not ${want}`);

test('with enough power and thick lines everybody gets all they need, and no more is made than that', () => {
  const { served, made, short, tight } = balance({
    lines: [{ a: 'x', b: 'y', carries: 6 }],
    sources: [{ field: 'x', gives: 8 }],
    users: [{ field: 'y', needs: 4 }, { field: 'x', needs: 1 }],
  });
  assert.deepEqual(served, [1, 1]);
  near(made[0], 5, 'made');
  assert.deepEqual(short, [null, null]);
  assert.equal(tight.size, 0);
});

test('too little power is shared fairly, by how much each needs', () => {
  const { served, made, short } = balance({
    lines: [{ a: 'x', b: 'y', carries: 9 }, { a: 'y', b: 'z', carries: 9 }],
    sources: [{ field: 'x', gives: 4 }],
    users: [{ field: 'y', needs: 2 }, { field: 'z', needs: 6 }],
  });
  near(served[0], .5, 'the near one');
  near(served[1], .5, 'the far one');
  near(made[0], 4, 'made');
  assert.deepEqual(short, ['power', 'power']);
});

test('a source of a later turn gives only what those before it cannot, however near it is', () => {
  const net = {
    lines: [{ a: 'x', b: 'y', carries: 6 }, { a: 'y', b: 'z', carries: 6 }, { a: 'z', b: 'home', carries: 6 }],
    sources: [{ field: 'home', gives: 8, turn: 2 }, { field: 'x', gives: 4 }, { field: 'z', gives: 2, turn: 1 }],
  };
  for (const [needs, last, first, second] of [[3, 0, 3, 0], [4, 0, 4, 0], [5, 0, 4, 1], [8, 2, 4, 2], [20, 8, 4, 2]]) {
    const { made, served } = balance({ ...net, users: [{ field: 'home', needs }] });
    [last, first, second].forEach((gives, i) => near(made[i], gives, `source ${i} for ${needs}`));
    near(served[0], Math.min(1, (last + first + second) / needs), `share of ${needs}`);
  }
});

test('who goes first gets all of its share before anyone else gets some, and too little of it is shared among those alone', () => {
  const net = { lines: [{ a: 'x', b: 'y', carries: 9 }], sources: [{ field: 'x', gives: 6 }] };
  const users = [{ field: 'x', needs: 4, turn: 1 }, { field: 'y', needs: 4 }, { field: 'x', needs: 4, turn: 1 }];
  const some = balance({ ...net, users });
  [.25, 1, .25].forEach((share, i) => near(some.served[i], share, `user ${i}`));
  const none = balance({ ...net, users: [...users, { field: 'x', needs: 4 }] });
  [0, .75, 0, .75].forEach((share, i) => near(none.served[i], share, `user ${i} of more`));
  near(none.made[0], 6, 'made');
  // A full line on the way of one that goes first leaves the rest to the others.
  const thin = balance({ ...net, lines: [{ a: 'x', b: 'y', carries: 2 }], users });
  [.5, .5, .5].forEach((share, i) => near(thin.served[i], share, `user ${i} by a thin line`));
  assert.equal(thin.short[1], 'line');
});

test('a full line holds back only those behind it, and is told apart from one that could be thicker for nothing', () => {
  const { served, loads, tight, short } = balance({
    lines: [{ a: 'x', b: 'y', carries: 3 }, { a: 'x', b: 'z', carries: 2 }],
    sources: [{ field: 'x', gives: 20 }],
    users: [{ field: 'y', needs: 4 }, { field: 'z', needs: 2 }],
  });
  near(served[0], .75, 'behind the full line');
  near(served[1], 1, 'beside it');
  near(loads[0], 3, 'the full line');
  assert.deepEqual([...tight], [0], 'the second is full too, but nobody is short behind it');
  assert.deepEqual(short, ['line', null]);
});

test('whoever no line joins to any power gets none, and that is why', () => {
  const { served, short } = balance({ lines: [], sources: [{ field: 'x', gives: 8 }], users: [{ field: 'y', needs: 2 }] });
  assert.deepEqual([served, short], [[0], ['apart']]);
});

test('several users and sources on one field add up, and power goes round by another way where the short one is full', () => {
  const { served, made } = balance({
    lines: [{ a: 'x', b: 'y', carries: 3 }, { a: 'x', b: 'z', carries: 3 }, { a: 'z', b: 'y', carries: 3 }],
    sources: [{ field: 'x', gives: 4 }, { field: 'x', gives: 4 }],
    users: [{ field: 'y', needs: 3 }, { field: 'y', needs: 3 }],
  });
  assert.deepEqual(served.map(share => share.toFixed(6)), ['1.000000', '1.000000']);
  near(made[0] + made[1], 6, 'made');
});

test('what could still get to a field is what the sources have left that the lines let through, whoever else sits between', () => {
  const net = {
    lines: [{ a: 'gate', b: 'x', carries: 6 }, { a: 'gate', b: 'y', carries: 3 }, { a: 'gate', b: 'z', carries: 3 }],
    sources: [{ field: 'x', gives: 16 }], users: [{ field: 'x', needs: 2 }, { field: 'y', needs: 1 }, { field: 'z', needs: 1 }],
  };
  const { served } = balance(net);
  near([...spareAt(net, served, 'gate').values()].reduce((sum, n) => sum + n, 0), 4, 'what is left');
});

test('on any net, no line carries more than it can, no source gives more, and what is made is what is used', () => {
  const chance = chanceOf('nets');
  const names = [...'abcdefgh'];
  for (let round = 0; round < 200; round++) {
    const lines = names.flatMap((a, i) => names.slice(i + 1).filter(() => chance() < .3).map(b => ({ a, b, carries: 3 + 3 * Math.floor(chance() * 2) })));
    const some = most => Array.from({ length: 1 + Math.floor(chance() * 5) }, () => ({ field: names[Math.floor(chance() * names.length)], n: .25 + chance() * most }));
    const sources = some(8).map(({ field, n }) => ({ field, gives: n })), users = some(6).map(({ field, n }) => ({ field, needs: n }));
    const { served, made, loads } = balance({ lines, sources, users });
    lines.forEach(({ carries }, i) => assert.ok(Math.abs(loads[i]) <= carries + 1e-6, 'a line carries too much'));
    sources.forEach(({ gives }, i) => assert.ok(made[i] <= gives + 1e-6, 'a source gives too much'));
    served.forEach(share => assert.ok(share >= 0 && share <= 1 + 1e-6));
    near(made.reduce((sum, n) => sum + n, 0), users.reduce((sum, { needs }, i) => sum + needs * served[i], 0), 'made and used');
  }
});
