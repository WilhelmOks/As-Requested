// Files a report sent from the game's feedback form as an issue in a GitHub repository, with its
// screenshots and the player's save stored as files in that repository and linked from the issue.
//
// It runs as a Google Apps Script web app, not in the game, because filing an issue takes a
// GitHub key, and anything in the game's page can be read by whoever opens it. README.md beside
// it says how to set it up. It is not part of the game: nothing in the game loads it.
//
// Settings, kept in the script's own properties rather than here:
//   GITHUB_TOKEN  a fine-grained token allowed to write issues and contents of REPO
//   REPO          the repository reports are filed in, as "owner/name"
//
// Apps Script answers every request as a success, so each answer says in itself whether the
// report was filed: { ok: true, number }, or { ok: false, error }.

/**
 * The GitHub label each kind of report the game offers is filed under. A kind the game sends that
 * is missing here is refused, so the two cannot drift apart without it being noticed.
 */
const LABELS = { bug: 'bug', idea: 'enhancement' };

/**
 * The most a report may weigh, in characters of the request: the cap on what anyone who finds
 * this script's address can make it store. The game shrinks screenshots before sending, so a
 * report with several of them stays well inside it.
 */
const MAX_REPORT_CHARACTERS = 10 * 1024 * 1024;

/** The longest an issue's title may run, in characters, before it is cut short. */
const MAX_TITLE = 80;

/** Where in REPO the files a report brings are stored. */
const FILES_FOLDER = 'reports';

/** @param {{ postData: { contents: string } }} request */
function doPost(request) {
  const settings = PropertiesService.getScriptProperties();
  const env = { token: settings.getProperty('GITHUB_TOKEN'), repo: settings.getProperty('REPO') };
  if (!env.token) return answer({ ok: false, error: "The script's property GITHUB_TOKEN is not set." });
  if (!env.repo) return answer({ ok: false, error: "The script's property REPO is not set." });

  const raw = request.postData.contents;
  if (raw.length > MAX_REPORT_CHARACTERS) return answer({ ok: false, error: 'The report is too large.' });
  let report;
  try {
    report = JSON.parse(raw);
  } catch (error) {
    return answer({ ok: false, error: 'The report is not readable.' });
  }
  const label = LABELS[report.kind];
  if (!label) return answer({ ok: false, error: `Reports of kind "${report.kind}" are not taken.` });
  if (typeof report.text !== 'string' || !report.text.trim()) return answer({ ok: false, error: 'The report says nothing.' });
  if (typeof report.save !== 'string') return answer({ ok: false, error: 'The report brings no save.' });

  try {
    return answer({ ok: true, number: file(report, label, env) });
  } catch (error) {
    return answer({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
}

/**
 * Stores the report's files, then files the issue linking them.
 * @param {Record<string, any>} report @param {string} label @param {{ token: string, repo: string }} env
 * @returns {number} the new issue's number
 */
function file(report, label, env) {
  const id = `${new Date().toISOString().replace(/[:.]/g, '-')}-${Utilities.getUuid().slice(0, 8)}`;
  const shots = (report.screenshots || []).map((shot, i) => {
    const extension = shot.type === 'image/png' ? 'png' : 'jpg';
    return store(`${id}-screenshot-${i + 1}.${extension}`, shot.data, env);
  });
  const save = store(`${id}-save.json`, Utilities.base64Encode(report.save, Utilities.Charset.UTF_8), env);

  const text = report.text.trim();
  const firstLine = text.split('\n')[0];
  const title = firstLine.length > MAX_TITLE ? `${firstLine.slice(0, MAX_TITLE - 1)}…` : firstLine;
  const name = (report.name || '').trim();
  const rows = Object.entries(report.context || {}).map(([key, value]) => `| ${cell(key)} | ${cell(value)} |`);
  const body = [
    text,
    name ? `\n— ${name}` : '',
    '\n| | |\n|---|---|',
    ...rows,
    shots.length ? `\n**Screenshots**\n\n${shots.map((url, i) => `[![Screenshot ${i + 1}](${url}?raw=true)](${url})`).join('\n\n')}` : '',
    `\n**Save:** [${id}-save.json](${save})`,
  ].join('\n');

  return github(`/repos/${env.repo}/issues`, 'post', { title, body, labels: [label] }, env).number;
}

/**
 * Stores a file in REPO and gives back the address it can be seen at there.
 * @param {string} name @param {string} base64 @param {{ token: string, repo: string }} env
 */
function store(name, base64, env) {
  const path = `${FILES_FOLDER}/${name}`;
  return github(`/repos/${env.repo}/contents/${path}`, 'put', { message: `Add ${path}`, content: base64 }, env).content.html_url;
}

/**
 * Calls GitHub's API, and throws with what GitHub said when it refuses.
 * @param {string} route @param {string} method @param {object} payload @param {{ token: string }} env
 */
function github(route, method, payload, env) {
  const response = UrlFetchApp.fetch(`https://api.github.com${route}`, {
    method,
    contentType: 'application/json',
    headers: {
      Authorization: `Bearer ${env.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    payload: JSON.stringify(payload),
    // A refusal comes back as an answer to read rather than as an exception without GitHub's words.
    muteHttpExceptions: true,
  });
  const status = response.getResponseCode();
  let said = {};
  try {
    said = JSON.parse(response.getContentText());
  } catch (error) {
    // Not JSON: the status alone says what happened.
  }
  if (status < 200 || status >= 300) throw new Error(`GitHub refused ${method.toUpperCase()} ${route}: ${said.message || status}`);
  return said;
}

/** @param {{ ok: boolean, number?: number, error?: string }} payload */
function answer(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

/** A value fit for a Markdown table cell. @param {unknown} value */
function cell(value) {
  return String(value).replace(/\|/g, '\\|').replace(/\n/g, ' ');
}
