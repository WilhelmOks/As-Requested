import { test } from 'node:test';
import assert from 'node:assert/strict';

import worker from '../relay/feedback-worker.js';
import { errorKind, feedbackKinds } from '../js/data/feedback.js';

const env = { GITHUB_TOKEN: 'test-token', REPO: 'owner/feedback', ALLOWED_ORIGIN: 'https://owner.github.io' };

/**
 * Stands in for GitHub's API: answers as GitHub does, and records every call made to it.
 * @returns {{ calls: { method: string, url: string, payload: any }[] }}
 */
function fakeGitHub() {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const payload = JSON.parse(init.body);
    calls.push({ method: init.method, url: String(url), payload });
    if (init.method === 'PUT') {
      const path = String(url).split('/contents/')[1];
      return Response.json({ content: { html_url: `https://github.com/owner/feedback/blob/main/${path}` } }, { status: 201 });
    }
    return Response.json({ number: 7 }, { status: 201 });
  };
  return { calls };
}

/** @param {object} report @param {string} [origin] */
function send(report, origin = env.ALLOWED_ORIGIN) {
  return worker.fetch(new Request('https://relay.test/', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(report),
  }), env);
}

const report = {
  kind: 'bug',
  text: 'The presses stop\nafter the second one is bought.',
  name: 'Kim',
  context: { Version: 'alpha (210)', Language: 'de' },
  screenshots: [{ type: 'image/jpeg', data: btoa('picture') }],
  save: '{"format":3,"state":{}}',
};

test('a report becomes an issue under its label, linking its screenshot and save stored in the repository', async () => {
  const { calls } = fakeGitHub();
  const response = await send(report);
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { number: 7 });
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), env.ALLOWED_ORIGIN);

  const stored = calls.filter(call => call.method === 'PUT');
  assert.equal(stored.length, 2, 'the screenshot and the save are stored');
  assert.ok(stored.every(call => call.url.startsWith('https://api.github.com/repos/owner/feedback/contents/reports/')));
  assert.equal(atob(stored[1].payload.content), report.save);

  const issue = calls.find(call => call.method === 'POST');
  assert.equal(issue?.url, 'https://api.github.com/repos/owner/feedback/issues');
  assert.deepEqual(issue.payload.labels, ['bug']);
  assert.equal(issue.payload.title, 'The presses stop');
  for (const call of stored) {
    const path = call.url.split('/contents/')[1];
    assert.ok(issue.payload.body.includes(path), `the issue links ${path}`);
  }
  assert.match(issue.payload.body, /\| Version \| alpha \(210\) \|/);
  assert.match(issue.payload.body, /— Kim/);
});

test('a save with letters outside ASCII is stored as the same text', async () => {
  const { calls } = fakeGitHub();
  const save = '{"note":"Größe — ✓"}';
  await send({ ...report, screenshots: [], save });
  const stored = calls.find(call => call.method === 'PUT');
  const bytes = Uint8Array.from(atob(stored.payload.content), c => c.charCodeAt(0));
  assert.equal(new TextDecoder().decode(bytes), save);
});

test('a report of a kind the relay does not know, from elsewhere, or saying nothing is refused and files nothing', async () => {
  const { calls } = fakeGitHub();
  assert.equal((await send({ ...report, kind: 'praise' })).status, 400);
  assert.equal((await send({ ...report, text: '  ' })).status, 400);
  assert.equal((await send(report, 'https://elsewhere.test')).status, 403);
  assert.equal(calls.length, 0);
});

test('every kind of report the game offers is one the relay files, errors included', async () => {
  for (const kind of feedbackKinds) {
    fakeGitHub();
    assert.equal((await send({ ...report, kind: kind.id })).status, 201, `the relay refuses "${kind.id}"`);
  }
  assert.ok(feedbackKinds.some(kind => kind.id === errorKind), 'errors are reported as a kind the form offers');
});

test('GitHub refusing is passed back to the game in words', async () => {
  globalThis.fetch = async () => Response.json({ message: 'Bad credentials' }, { status: 401 });
  const response = await send(report);
  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /Bad credentials/);
});
