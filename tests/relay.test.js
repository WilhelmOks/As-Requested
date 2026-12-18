import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import { errorKind, feedbackKinds } from '../js/data/feedback.js';

const script = readFileSync(new URL('../relay/feedback.gs', import.meta.url), 'utf8');

/**
 * Runs the relay script as Apps Script would, with Google's services and GitHub's API stood in
 * for: GitHub answers as it does, and every call made to it is recorded.
 * @param {{ properties?: Record<string, string>, refuse?: string }} [options]  refuse: GitHub
 *   turns every call down with this message
 */
function relay({ properties = { GITHUB_TOKEN: 'test-token', REPO: 'owner/feedback' }, refuse } = {}) {
  /** @type {{ method: string, url: string, payload: any }[]} */
  const calls = [];
  const context = vm.createContext({
    PropertiesService: { getScriptProperties: () => ({ getProperty: key => properties[key] ?? null }) },
    Utilities: {
      getUuid: () => '12345678-aaaa-bbbb-cccc-dddddddddddd',
      Charset: { UTF_8: 'utf8' },
      base64Encode: (text, charset) => Buffer.from(text, charset).toString('base64'),
    },
    UrlFetchApp: {
      fetch: (url, options) => {
        calls.push({ method: options.method, url, payload: JSON.parse(options.payload) });
        const reply = (status, body) => ({ getResponseCode: () => status, getContentText: () => JSON.stringify(body) });
        if (refuse) return reply(401, { message: refuse });
        if (options.method === 'put') {
          const path = url.split('/contents/')[1];
          return reply(201, { content: { html_url: `https://github.com/owner/feedback/blob/main/${path}` } });
        }
        return reply(201, { number: 7 });
      },
    },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: content => ({ setMimeType: () => ({ content }) }),
    },
  });
  vm.runInContext(script, context);
  /** @param {object} report */
  const send = report => JSON.parse(context.doPost({ postData: { contents: JSON.stringify(report) } }).content);
  return { send, calls };
}

const report = {
  kind: 'bug',
  text: 'The presses stop\nafter the second one is bought.',
  name: 'Kim',
  context: { Version: 'alpha (210)', Language: 'de' },
  screenshots: [{ type: 'image/jpeg', data: Buffer.from('picture').toString('base64') }],
  save: '{"format":3,"state":{}}',
};

test('a report becomes an issue under its label, linking its screenshot and save stored in the repository', () => {
  const { send, calls } = relay();
  assert.deepEqual(send(report), { ok: true, number: 7 });

  const stored = calls.filter(call => call.method === 'put');
  assert.equal(stored.length, 2, 'the screenshot and the save are stored');
  assert.ok(stored.every(call => call.url.startsWith('https://api.github.com/repos/owner/feedback/contents/reports/')));
  assert.equal(Buffer.from(stored[1].payload.content, 'base64').toString('utf8'), report.save);

  const issue = calls.find(call => call.method === 'post');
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

test('a save with letters outside ASCII is stored as the same text', () => {
  const { send, calls } = relay();
  const save = '{"note":"Größe — ✓"}';
  send({ ...report, screenshots: [], save });
  const stored = calls.find(call => call.method === 'put');
  assert.equal(Buffer.from(stored.payload.content, 'base64').toString('utf8'), save);
});

test('a report of a kind the relay does not know, or saying nothing, is refused and files nothing', () => {
  const { send, calls } = relay();
  assert.equal(send({ ...report, kind: 'praise' }).ok, false);
  assert.equal(send({ ...report, text: '  ' }).ok, false);
  assert.equal(calls.length, 0);
});

test('every kind of report the game offers is one the relay files, errors included', () => {
  for (const kind of feedbackKinds) {
    assert.equal(relay().send({ ...report, kind: kind.id }).ok, true, `the relay refuses "${kind.id}"`);
  }
  assert.ok(feedbackKinds.some(kind => kind.id === errorKind), 'errors are reported as a kind the form offers');
});

test('GitHub refusing, or a setting missing, is passed back to the game in words', () => {
  const refused = relay({ refuse: 'Bad credentials' }).send(report);
  assert.equal(refused.ok, false);
  assert.match(refused.error, /Bad credentials/);

  const unset = relay({ properties: { REPO: 'owner/feedback' } }).send(report);
  assert.equal(unset.ok, false);
  assert.match(unset.error, /GITHUB_TOKEN/);
});
