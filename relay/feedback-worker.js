// Files a report sent from the game's feedback form as an issue in a GitHub repository, with its
// screenshots and the player's save stored as files in that repository and linked from the issue.
//
// It runs on Cloudflare Workers, not in the game, because filing an issue takes a GitHub key, and
// anything in the game's page can be read by whoever opens it. README.md beside it says how to
// set it up. It is not part of the game: nothing in the game imports it.
//
// Settings, kept in the worker's own settings rather than here:
//   GITHUB_TOKEN    secret: a fine-grained token allowed to write issues and contents of REPO
//   REPO            the repository reports are filed in, as "owner/name"
//   ALLOWED_ORIGIN  the address the game is served from, such as "https://owner.github.io"

/**
 * The GitHub label each kind of report the game offers is filed under. A kind the game sends that
 * is missing here is refused, so the two cannot drift apart without it being noticed.
 */
const LABELS = { bug: 'bug', idea: 'enhancement' };

/**
 * The most a report may weigh, in characters of the request: the cap on what anyone who finds
 * this worker's address can make it store. The game shrinks screenshots before sending, so a report
 * with several of them stays well inside it.
 */
const MAX_REPORT_BYTES = 10 * 1024 * 1024;

/** The longest an issue's title may run, in characters, before it is cut short. */
const MAX_TITLE = 80;

/** Where in REPO the files a report brings are stored. */
const FILES_FOLDER = 'reports';

export default {
  /** @param {Request} request @param {Record<string, string>} env */
  async fetch(request, env) {
    for (const name of ['GITHUB_TOKEN', 'REPO', 'ALLOWED_ORIGIN']) {
      if (!env[name]) return reply({ error: `The worker's setting ${name} is not set.` }, 500, env);
    }
    if (request.method === 'OPTIONS') return reply(null, 204, env);
    if (request.method !== 'POST') return reply({ error: 'Reports are sent with POST.' }, 405, env);
    if (request.headers.get('Origin') !== env.ALLOWED_ORIGIN) return reply({ error: 'Reports are taken from the game only.' }, 403, env);

    const raw = await request.text();
    if (raw.length > MAX_REPORT_BYTES) return reply({ error: 'The report is too large.' }, 413, env);
    /** @type {Report} */
    let report;
    try {
      report = JSON.parse(raw);
    } catch {
      return reply({ error: 'The report is not readable.' }, 400, env);
    }
    const label = LABELS[report.kind];
    if (!label) return reply({ error: `Reports of kind "${report.kind}" are not taken.` }, 400, env);
    if (typeof report.text !== 'string' || !report.text.trim()) return reply({ error: 'The report says nothing.' }, 400, env);
    if (typeof report.save !== 'string') return reply({ error: 'The report brings no save.' }, 400, env);

    try {
      const number = await file(report, label, env);
      return reply({ number }, 201, env);
    } catch (error) {
      return reply({ error: error instanceof Error ? error.message : String(error) }, 502, env);
    }
  },
};

/**
 * What the game sends.
 * @typedef {object} Report
 * @property {string} kind  one of LABELS' keys
 * @property {string} text  what the player wrote
 * @property {string} [name]  who sent it, if they said
 * @property {Record<string, string>} context  facts about the game and device, shown as a table
 * @property {{ type: string, data: string }[]} [screenshots]  each as base64
 * @property {string} save  the player's save, as the game keeps it
 */

/**
 * Stores the report's files, then files the issue linking them.
 * @param {Report} report @param {string} label @param {Record<string, string>} env
 * @returns {Promise<number>} the new issue's number
 */
async function file(report, label, env) {
  const id = `${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomUUID().slice(0, 8)}`;
  const shots = [];
  for (const [i, shot] of (report.screenshots ?? []).entries()) {
    const extension = shot.type === 'image/png' ? 'png' : 'jpg';
    shots.push(await store(`${id}-screenshot-${i + 1}.${extension}`, shot.data, env));
  }
  const save = await store(`${id}-save.json`, toBase64(report.save), env);

  const firstLine = report.text.trim().split('\n')[0];
  const title = firstLine.length > MAX_TITLE ? `${firstLine.slice(0, MAX_TITLE - 1)}…` : firstLine;
  const rows = Object.entries(report.context ?? {}).map(([key, value]) => `| ${cell(key)} | ${cell(value)} |`);
  const body = [
    report.text.trim(),
    report.name?.trim() ? `\n— ${report.name.trim()}` : '',
    '\n| | |\n|---|---|',
    ...rows,
    shots.length ? `\n**Screenshots**\n\n${shots.map((url, i) => `[![Screenshot ${i + 1}](${url}?raw=true)](${url})`).join('\n\n')}` : '',
    `\n**Save:** [${id}-save.json](${save})`,
  ].join('\n');

  const issue = await github(`/repos/${env.REPO}/issues`, 'POST', { title, body, labels: [label] }, env);
  return issue.number;
}

/**
 * Stores a file in REPO and gives back the address it can be seen at there.
 * @param {string} name @param {string} base64 @param {Record<string, string>} env
 */
async function store(name, base64, env) {
  const path = `${FILES_FOLDER}/${name}`;
  const made = await github(`/repos/${env.REPO}/contents/${path}`, 'PUT', { message: `Add ${path}`, content: base64 }, env);
  return made.content.html_url;
}

/**
 * Calls GitHub's API, and throws with what GitHub said when it refuses.
 * @param {string} route @param {string} method @param {object} payload @param {Record<string, string>} env
 */
async function github(route, method, payload, env) {
  const response = await fetch(`https://api.github.com${route}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      // GitHub refuses calls that do not say what is making them.
      'User-Agent': 'as-requested-feedback',
    },
    body: JSON.stringify(payload),
  });
  const answer = await response.json();
  if (!response.ok) throw new Error(`GitHub refused ${method} ${route}: ${answer.message ?? response.status}`);
  return answer;
}

/** @param {unknown} payload @param {number} status @param {Record<string, string>} env */
function reply(payload, status, env) {
  return new Response(payload === null ? null : JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN ?? '',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin',
    },
  });
}

/** Text as base64 of its UTF-8 bytes, as GitHub takes a file's content. @param {string} text */
function toBase64(text) {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** A value fit for a Markdown table cell. @param {string} value */
function cell(value) {
  return String(value).replace(/\|/g, '\\|').replace(/\n/g, ' ');
}
