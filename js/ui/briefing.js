// What a new test opens with: what the player is, who set the task, and the task itself. The
// page is built only once the task is accepted.

import { text } from '../data/text.js';
import { tr } from '../lang.js';

/**
 * Shows the briefing in place of the page, one part after another.
 * @param {() => void} accept  called once, when the player accepts the task
 */
export function showBriefing(accept) {
  const line = (/** @type {import('../lang.js').Localized} */ entry) => `<p>${tr(entry)}</p>`;
  const parts = [
    line(text.briefingWhat),
    line(text.briefingTeam),
    line(text.briefingStart),
    line(text.briefingProtocol),
    `<p class="briefing-task"><span class="brand-task-id">${tr(text.taskId)}</span><span class="briefing-quote">${tr(text.quote, { s: tr(text.task) })}</span></p>`,
    line(text.briefingNothingElse),
    `<button type="button" class="briefing-accept">${tr(text.acceptTask)}</button>`,
  ];
  document.body.innerHTML = `
    <main class="briefing">
      <div class="briefing-inner">
        <h1 class="brand-mark">As Requested</h1>
        ${parts.map((part, step) => `<div class="briefing-step" style="--step: ${step}">${part}</div>`).join('')}
      </div>
    </main>`;
  const button = document.querySelector('.briefing-accept');
  if (!button) throw new Error('The briefing was drawn without its accept button.');
  button.addEventListener('click', accept, { once: true });
}
