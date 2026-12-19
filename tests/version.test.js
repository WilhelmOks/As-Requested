import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

import { build } from '../js/data/version.js';
import { buildIn } from '../js/ui/new-version.js';

// Without the hook a commit still goes through, and the build number quietly stops counting.
test('this clone runs the hook that counts the build number up with every commit', () => {
  let hooks = '';
  try {
    hooks = execFileSync('git', ['config', '--get', 'core.hooksPath'], { encoding: 'utf8' }).trim();
  } catch {
    // git says nothing when it is not set
  }
  assert.equal(hooks, '.githooks', 'Switch the hook on once in this clone: git config core.hooksPath .githooks');
});

test('the build number is read out of the file that holds it, which is how a running game notices a newer one', () => {
  const source = readFileSync(new URL('../js/data/version.js', import.meta.url), 'utf8');
  assert.equal(buildIn(source), build);
  assert.equal(buildIn('<!DOCTYPE html>'), null);
});
