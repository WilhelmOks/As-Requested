// The buttons that choose the language the game is written in, wherever that choice is offered.

import { languages } from '../data/languages.js';
import { language } from '../lang.js';

/** One button for each language, each in its own name, the current one pressed. */
export function languageButtons() {
  return languages.map(lang => `
    <button type="button" class="language" data-action="language" data-id="${lang.id}" lang="${lang.id}"
      aria-pressed="${lang.id === language()}">${lang.name}</button>`).join('');
}
