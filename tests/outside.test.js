import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { closeFromOutside } from '../js/ui/outside.js';

const inside = { clientX: 150, clientY: 150 }, beside = { clientX: 50, clientY: 150 };
/** @type {any} */
let dialog;
/** A press that begins and ends somewhere, on the dialog itself unless said otherwise. @param {any} from @param {any} [to] */
function press(from, to = from) {
  dialog.hear.pointerdown({ target: dialog, ...from });
  dialog.hear.click({ target: dialog, ...to });
}

beforeEach(() => {
  dialog = {
    closed: 0,
    hear: {},
    addEventListener(/** @type {string} */ name, /** @type {any} */ hear) { this.hear[name] = hear; },
    getBoundingClientRect: () => ({ left: 100, top: 100, right: 200, bottom: 200 }),
    close() { this.closed += 1; },
  };
  closeFromOutside(dialog, new AbortController().signal);
});

test('a press beside a dialog closes it, on whichever side', () => {
  for (const at of [beside, { clientX: 250, clientY: 150 }, { clientX: 150, clientY: 50 }, { clientX: 150, clientY: 250 }]) press(at);
  assert.equal(dialog.closed, 4);
});

test('a press in it does not, nor one that only begins or ends beside it', () => {
  press(inside);
  press(inside, beside);
  press({ target: 'the text', ...inside }, beside);
  press(beside, inside);
  assert.equal(dialog.closed, 0);
});

test('a button pressed by the keyboard, which the browser has at the corner of the window, closes nothing by itself', () => {
  dialog.hear.pointerdown({ target: dialog, ...beside });
  dialog.hear.click({ target: 'a button', clientX: 0, clientY: 0 });
  dialog.hear.click({ target: dialog, ...beside });
  assert.equal(dialog.closed, 0);
});
