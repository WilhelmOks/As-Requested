// The feedback form: what the player writes, the screenshots they add and their save, sent to the
// relay that files them as an issue (relay/feedback.gs).

import { feedbackKinds, relayUrl, screenshotMaxSide, screenshotQuality } from '../data/feedback.js';
import { text } from '../data/text.js';
import { build, release } from '../data/version.js';
import { clock } from '../format.js';
import { language, tr } from '../lang.js';
import { saveText } from '../game/save.js';

/**
 * Wires the form in the page's #feedback dialog.
 * @param {import('../game/state.js').GameState} state
 * @param {AbortSignal} signal  ends the form's listening, with the view's
 */
export function feedbackForm(state, signal) {
  const dialog = /** @type {HTMLDialogElement} */ (find('feedback'));
  const form = /** @type {HTMLFormElement} */ (find('feedback-form'));
  const kinds = find('feedback-kinds');
  const words = /** @type {HTMLTextAreaElement} */ (find('feedback-text'));
  const name = /** @type {HTMLInputElement} */ (find('feedback-name'));
  const shots = /** @type {HTMLInputElement} */ (find('feedback-shots'));
  const send = /** @type {HTMLButtonElement} */ (find('feedback-send'));
  const status = find('feedback-status');

  kinds.innerHTML = feedbackKinds.map((kind, i) => `
    <label class="toggle">
      <input type="radio" name="feedback-kind" value="${kind.id}"${i === 0 ? ' checked' : ''}>
      <span>${tr(kind.label)}</span>
    </label>`).join('');

  form.addEventListener('submit', event => {
    event.preventDefault();
    void submit();
  }, { signal });

  async function submit() {
    send.disabled = true;
    say(tr(text.feedbackSending), null);
    try {
      if (!relayUrl) throw new Error('no address for the relay is set in js/data/feedback.js');
      const screenshots = await Promise.all([...(shots.files ?? [])].map(shrink));
      const kind = /** @type {HTMLInputElement | null} */ (kinds.querySelector('input:checked'));
      const response = await fetch(relayUrl, {
        method: 'POST',
        // Sent as plain text, the browser sends it straight away rather than asking the relay
        // first whether it may, a question Apps Script cannot answer.
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          kind: kind?.value ?? feedbackKinds[0].id,
          text: words.value,
          name: name.value,
          context: context(state),
          screenshots,
          save: saveText(state, Date.now()),
        }),
      });
      // The relay says in its answer whether the report was filed; anything else, such as a
      // page about an error of the host's, means it was not.
      const answer = await response.json().catch(() => null);
      if (answer?.ok !== true) throw new Error(answer?.error ?? `the relay gave no answer (HTTP ${response.status})`);
      words.value = '';
      shots.value = '';
      say(tr(text.feedbackSent), 'is-done');
    } catch (error) {
      say(tr(text.feedbackFailed, { problem: error instanceof Error ? error.message : String(error) }), 'is-warning');
    } finally {
      send.disabled = false;
    }
  }

  /** @param {string} line @param {'is-done' | 'is-warning' | null} mood */
  function say(line, mood) {
    status.textContent = line;
    status.classList.toggle('is-done', mood === 'is-done');
    status.classList.toggle('is-warning', mood === 'is-warning');
  }

  /**
   * Opens the form, as it was left or begun with what is given.
   * @param {{ kind: string, text: string }} [start]
   */
  function open(start) {
    if (start) {
      if (!feedbackKinds.some(kind => kind.id === start.kind)) throw new Error(`The feedback form offers no kind "${start.kind}".`);
      for (const input of kinds.querySelectorAll('input')) input.checked = input.value === start.kind;
      words.value = start.text;
    }
    say('', null);
    if (!dialog.open) dialog.showModal();
    words.focus();
    words.setSelectionRange(words.value.length, words.value.length);
  }

  function close() {
    dialog.close();
  }

  return { open, close };
}

/**
 * Facts about the game and the device that help make sense of a report, by what the developer
 * reading it would call them.
 * @param {import('../game/state.js').GameState} state
 */
function context(state) {
  return {
    Version: tr(text.versionLabel, { release, build }),
    Language: language(),
    Browser: navigator.userAgent,
    Screen: `${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio}x`,
    'Play time': clock(state.time),
    'Ducks made': String(Math.floor(state.ducksMade)),
  };
}

/**
 * A screenshot shrunk to fit screenshotMaxSide and stored as a JPEG, as base64.
 * @param {File} file
 * @returns {Promise<{ type: string, data: string }>}
 */
async function shrink(file) {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, screenshotMaxSide / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const context2d = canvas.getContext('2d');
  if (!context2d) throw new Error('this browser cannot draw a screenshot to shrink it');
  context2d.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', screenshotQuality));
  if (!blob) throw new Error(`the screenshot ${file.name} could not be stored`);
  const url = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(/** @type {string} */ (reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  return { type: blob.type, data: url.slice(url.indexOf(',') + 1) };
}

/** @param {string} id */
function find(id) {
  const found = document.getElementById(id);
  if (!found) throw new Error(`The page has no element #${id} for the feedback form.`);
  return found;
}
