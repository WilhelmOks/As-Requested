import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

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
