// Any error the game does not catch comes up in a line across the top of the screen, saying what
// went wrong, where, and in which version, so whoever sees it can say what broke. The page loads
// this as a script of its own ahead of the game's, so it is listening even when the game's own
// scripts fail to load.

import { text } from '../data/text.js';
import { tr } from '../lang.js';
import { build, release } from '../data/version.js';

/**
 * Sent to the window when the player asks to report the error in sight; its detail is the line's
 * text. The game's feedback form, where there is one, opens on it.
 */
export const REPORT_ERROR = 'as-requested:report-error';

/** The line in sight, if any. @type {HTMLElement | null} */
let line = null;

// Listening while the event comes down to its target catches a script that failed to load, which
// is not passed back up to the window.
window.addEventListener('error', event => {
  const target = event.target;
  if (target instanceof HTMLScriptElement) {
    show(() => tr(text.errorLoad, { file: fileOf(target.src), version: version() }), fileOf(target.src));
    return;
  }
  // A picture or the like that did not load is not the game failing.
  if (target !== window) return;
  // Something another site put into the page, such as a browser add-on, is not the game failing either.
  if (event.filename && new URL(event.filename, location.href).origin !== location.origin) return;
  report(event.error ?? event.message, event.filename, event.lineno);
}, true);

window.addEventListener('unhandledrejection', event => report(event.reason));

/** @param {unknown} error @param {string} [file] @param {number} [lineNo] */
function report(error, file, lineNo) {
  const message = error instanceof Error ? error.message : String(error);
  const where = placeOf(error, file, lineNo);
  show(() => tr(text.errorLine, { message, where, version: version() }), [message, where].filter(Boolean).join(' · '));
}

/**
 * Brings the line up, unless one is already in sight: the first error is the one that says what
 * broke, and the same one usually comes again with every step after it. Once closed, the next
 * error brings it up again.
 * @param {() => string} words  the line in the player's language
 * @param {string} bare  what to show if the line cannot be put into words, because the game's
 *   text is itself what failed
 */
function show(words, bare) {
  if (line?.isConnected) return;
  let said;
  let closeLabel;
  let reportLabel;
  try {
    said = words();
    closeLabel = tr(text.close);
    reportLabel = tr(text.errorReport);
  } catch {
    said = `${bare} · ${release} (${build})`;
    closeLabel = '×';
    reportLabel = null;
  }
  line = document.createElement('div');
  line.className = 'error-line';
  line.setAttribute('role', 'alert');
  const say = document.createElement('span');
  say.textContent = said;
  line.append(say);
  // Only a game that is running has a form to report it in.
  if (reportLabel && document.getElementById('feedback')) {
    const report = document.createElement('button');
    report.type = 'button';
    report.className = 'error-report';
    report.textContent = reportLabel;
    const detail = said;
    report.addEventListener('click', () => window.dispatchEvent(new CustomEvent(REPORT_ERROR, { detail })));
    line.append(report);
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'error-close';
  close.textContent = '×';
  close.setAttribute('aria-label', closeLabel);
  close.addEventListener('click', () => line?.remove());
  line.append(close);
  document.body.append(line);
}

function version() {
  return tr(text.versionLabel, { release, build });
}

/**
 * Where an error was thrown, as a file and line: from the error's own trace where it has one,
 * otherwise from what the browser said about it; empty where neither says.
 * @param {unknown} error @param {string} [file] @param {number} [lineNo]
 */
function placeOf(error, file, lineNo) {
  const frame = error instanceof Error ? error.stack?.match(/([\w.-]+\.js):(\d+):\d+/) : null;
  if (frame) return `${frame[1]}:${frame[2]}`;
  return file ? `${fileOf(file)}:${lineNo}` : '';
}

/** @param {string} url */
function fileOf(url) {
  return url.split(/[?#]/)[0].split('/').pop() ?? url;
}
