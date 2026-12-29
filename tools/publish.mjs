// Puts the game up. GitHub Pages serves one branch of a repository, so the branch `pages` holds both
// versions: the released one, `main`, but for the sketches, and in a folder of its own the one in
// development, `dev`. Nothing is ever edited on `pages`; this makes it anew from the other two, and
// pushes all three together or none. Only what is committed is put up, but for the names the page calls its
// stylesheets by.
//
//   node tools/publish.mjs

import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { DEV_FOLDER } from '../js/storage.js';
import { buildIn } from '../js/ui/new-version.js';

/** Where what is only being tried out lies, which gives away what is still to come. */
const SKETCHES = 'sketches';

/** @param {string[]} args @param {Record<string, string>} [env] @param {string} [input] */
const git = (args, env, input = '') => execFileSync('git', args, {
  cwd: join(import.meta.dirname, '..'), encoding: 'utf8', env: { ...process.env, ...env }, input, stdio: ['pipe', 'pipe', 'inherit'],
}).trim();

/** @param {string} branch */
const buildOf = branch => buildIn(git(['show', `${branch}:js/data/version.js`]));

/**
 * Has the page of a branch call its stylesheets by their build. A browser may go on with one it has for a while, and
 * with newer scripts that makes a page neither of the two was made for.
 * @param {string} branch @param {string} path  where the page lies on `pages` @param {Record<string, string>} index
 */
function nameStyles(branch, path, index) {
  const page = git(['show', `${branch}:index.html`]);
  const named = page.replace(/(<link rel="stylesheet" href="[^"?]+)"/g, `$1?v=${buildOf(branch)}"`);
  if (named === page) throw new Error(`The page of ${branch} has no stylesheet to name.`);
  const blob = git(['hash-object', '-w', '--stdin'], undefined, `${named}\n`);
  git(['update-index', '--cacheinfo', `100644,${blob},${path}`], index);
}

git(['fetch', '--quiet', 'origin']);

// The branch is put together in an index of its own, so the files in the working folder stay as they are.
const scratch = mkdtempSync(join(tmpdir(), 'publish-'));
let tree;
try {
  const index = { GIT_INDEX_FILE: join(scratch, 'index') };
  git(['read-tree', 'main'], index);
  git(['rm', '-r', '--quiet', '--cached', '--force', '--ignore-unmatch', SKETCHES], index);
  git(['read-tree', `--prefix=${DEV_FOLDER}/`, 'dev'], index);
  // Both manifests name the same app, so a browser would take the version in development for an
  // update of the installed game. Without one it stays a page.
  git(['update-index', '--force-remove', `${DEV_FOLDER}/manifest.webmanifest`], index);
  nameStyles('main', 'index.html', index);
  nameStyles('dev', `${DEV_FOLDER}/index.html`, index);
  tree = git(['write-tree'], index);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

const before = git(['for-each-ref', '--format=%(objectname)', 'refs/remotes/origin/pages']);
const said = `main ${buildOf('main')}, dev ${buildOf('dev')}`;
const commit = git(['commit-tree', tree, ...(before ? ['-p', before] : []), '-m', `pages: ${said}`]);
git(['push', '--quiet', '--atomic', 'origin', 'main', 'dev', `${commit}:refs/heads/pages`]);
console.log(`Put up: ${said}.`);
