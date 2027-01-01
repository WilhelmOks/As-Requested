// The page's markup. It lives with the scripts rather than in index.html because a reload
// fetches index.html afresh but may take the scripts from the browser's cache, for as long as
// the host lets it keep them. Markup in index.html could then be newer than the scripts that
// fill it, and an element they look for would be missing. Kept here, the markup is always as
// old as the scripts.
//
// `data-text` names the text.js entry an element shows, `data-label` its accessible name.

import { SLIDER_STEPS } from './price-slider.js';

/**
 * A sign drawn as strokes through its own middle, so it sits in the middle of its button; a
 * font's minus and plus sit on its line of text instead.
 * @param {string} path
 */
const sign = path => `<svg class="sign" viewBox="-6 -6 12 12" aria-hidden="true"><path d="${path}"/></svg>`;
const MINUS = sign('M-5 0H5');
const PLUS = sign('M-5 0H5M0 -5V5');

/**
 * A name with the word that marks it while something new waits behind it: on a card's heading, and
 * on the buttons of a phone's two bars at the foot.
 * @param {string} name  the text.js entry of the name
 */
const markedName = name => `<span data-text="${name}"></span><span class="new-mark" data-text="newMark"></span>`;

/** Points down while its card is open, and sideways while it is folded. */
const CHEVRON = `<svg class="chevron" viewBox="-6 -6 12 12" aria-hidden="true"><path d="M-4 -2L0 2L4 -2"/></svg>`;

/**
 * Each card's title, as the text.js entry it shows, by the card's name in its `data-card`; in the
 * order the page reads.
 * @type {Record<string, string>}
 */
export const cardTitles = {
  shop: 'shopTitle', till: 'funds',
  supplies: 'suppliesTitle', materials: 'materialsTitle',
  bench: 'benchTitle', machines: 'machinesTitle',
  research: 'researchTitle', requisitions: 'requisitionsTitle', log: 'logTitle',
  waves: 'wavesTitle',
};

/**
 * A card's heading, which is also the button that folds the card away and opens it again.
 * @param {string} card  the card's name in its `data-card`, which its folding is kept under
 */
const head = card => {
  const title = cardTitles[card];
  if (!title) throw new Error(`Card "${card}" has no title.`);
  return `
  <header class="card-head">
    <h2 id="${card}-title"><button type="button" class="fold" data-action="fold" data-id="${card}" aria-expanded="true"><span class="fold-name">${markedName(title)}</span>${CHEVRON}</button></h2>
  </header>`;
};

/**
 * A part of a card that folds away to a heading of its own.
 * @param {string} name  its name in its `data-fold`, which its folding is kept under
 * @param {string} title  the text.js entry of its heading
 * @param {string} body  its content, as markup
 */
const part = (name, title, body) => `
  <section class="part" data-fold="${name}" id="${name}-part">
    <h3 class="part-head"><button type="button" class="fold" data-action="fold-part" data-id="${name}" aria-expanded="true"><span data-text="${title}"></span>${CHEVRON}</button></h3>
    ${body}
  </section>`;

/** What is still locked in a card, under what has been unlocked there. */
const LOCKS = '<ul class="lock-list list-after" data-locks hidden></ul>';

/** What the settings are grouped by, in order: the `id` of each group, and the text.js entry it goes by. */
const settingGroups = [
  { id: 'settings-display', title: 'settingsDisplay' },
  { id: 'settings-game', title: 'settingsGame' },
  { id: 'settings-about', title: 'settingsAbout' },
  { id: 'settings-dev', title: 'devMark' },
];

/** A group of settings: under a heading beside the others, or on a phone by itself under its tab. @param {string} id @param {string} body  its settings, as markup */
const settingGroup = (id, body) => {
  const group = settingGroups.find(group => group.id === id);
  if (!group) throw new Error(`There is no group of settings "${id}".`);
  return `<div class="setting-group" id="${id}">
        <h3 class="setting-group-title" data-text="${group.title}"></h3>${body}
      </div>`;
};

/** A cog: teeth all the way round a ring. */
const GEAR = `<svg class="gear" viewBox="-12 -12 24 24" aria-hidden="true">
  <circle r="5.5" fill="none" stroke="currentColor" stroke-width="4"/>
  ${[0, 45, 90, 135, 180, 225, 270, 315].map(deg =>
    `<rect x="-2.2" y="-11" width="4.4" height="5" rx="1" fill="currentColor" transform="rotate(${deg})"/>`).join('')}
</svg>`;

export const pageMarkup = `

  <header class="masthead">
    <div class="masthead-inner">
      <span class="version-label" id="version-label"></span>
      <div class="brand">
        <h1 class="brand-mark">As Requested</h1>
        <p class="brand-task"><span class="brand-task-id" data-text="taskId"></span> <span id="task-quote"></span></p>
        <p class="brand-plan" id="plan"><span class="brand-plan-label" data-text="nextStep"></span> <span id="next-step"></span></p>
      </div>
      <div class="tally" aria-live="off">
        <span class="tally-number" id="ducks-made">0</span>
        <span class="tally-label" data-text="tallyLabel"></span>
      </div>
      <button type="button" class="settings-open" data-action="settings" data-label="settings">${GEAR}</button>
    </div>
  </header>

  <div class="money-bar" id="money-bar" aria-live="off">
    <span class="money-bar-rate" id="bar-rate"></span>
    <span class="money-bar-funds" id="bar-funds"></span>
  </div>

  <main class="board" id="board">
    <div class="column" id="column-shop">
      <section class="card shop" data-card="shop" aria-labelledby="shop-title">
        ${head('shop')}
        <div class="price">
          <div class="price-label"><span data-text="price"></span> <span class="price-hint" data-text="priceHint"></span></div>
          <span class="price-value" id="price"></span>
          <div class="price-dial">
            <button type="button" class="price-step" id="price-down" data-action="price-down" data-label="priceDown">${MINUS}</button>
            <span class="price-track"><input type="range" class="price-slider" id="price-slider" min="0" max="${SLIDER_STEPS}" step="1" data-label="price"></span>
            <button type="button" class="price-step" id="price-up" data-action="price-up" data-label="priceUp">${PLUS}</button>
          </div>
          <p class="price-duck" id="duck-costs"></p>
        </div>
        <dl class="stats">
          <div><dt data-text="buyers"></dt><dd id="demand"></dd></div>
          <div><dt data-text="sold"></dt><dd id="sold"></dd></div>
        </dl>
        <div class="shelf">
          <div class="shelf-row" id="shelf"><span class="shelf-more" id="shelf-more" hidden></span></div>
          <p class="shelf-empty" id="shelf-empty" data-text="shelfEmpty"></p>
          <p class="shelf-look" id="shelf-look" hidden></p>
        </div>
        ${LOCKS}
      </section>

      <section class="card till" data-card="till" aria-labelledby="till-title">
        ${head('till')}
        <p class="till-funds" id="funds" aria-live="off"></p>
        <p class="till-rate" id="rate"></p>
        <details class="flows" data-fold="flows" open>
          <summary data-action="fold-part" data-id="flows" data-text="flowsTitle"></summary>
          <div class="flows-table" id="flows"></div>
        </details>
        ${LOCKS}
      </section>
    </div>

    <div class="column" id="column-storage">
      <section class="card supplies" data-card="supplies" aria-labelledby="supplies-title">
        ${head('supplies')}
        <div id="supplies"></div>
        ${LOCKS}
      </section>

      <section class="card materials" data-card="materials" aria-labelledby="materials-title">
        ${head('materials')}
        <div id="materials"></div>
      </section>

    </div>

    <div class="column" id="column-factory" data-start>
      <section class="card bench" data-card="bench" aria-labelledby="bench-title">
        ${head('bench')}
        ${part('preview', 'previewTitle', '<div class="bench-stage"><span id="bench-duck"></span><span id="bench-package"></span></div>')}
        ${part('style', 'styleTitle', '<div id="pickers"></div>')}
        ${part('packaging', 'packagingTitle', '<div id="packaging"></div>')}
        <button type="button" class="ship" id="ship" data-action="ship">
          <span class="ship-label" id="ship-label"></span>
          <span class="ship-price" id="ship-price"></span>
        </button>
        <p class="bench-note" id="bench-stock"></p>
        <p class="bench-note" id="bench-note"></p>
      </section>

      <section class="card machines" data-card="machines" aria-labelledby="machines-title">
        ${head('machines')}
        <div id="machines"></div>
        ${LOCKS}
      </section>
    </div>

    <div class="column" id="column-office">
      <section class="card research" data-card="research" aria-labelledby="research-title">
        ${head('research')}
        <div class="req research-box" id="research-box">
          <div class="req-main">
            <div class="req-name" data-text="researchName"></div>
            <div class="req-text" data-text="researchText"></div>
            <div class="req-effect" id="research-left"></div>
          </div>
          <button type="button" class="buy" id="research" data-action="research"></button>
        </div>
        <div class="req research-box list-after" id="package-research-box">
          <div class="req-main">
            <div class="req-name" data-text="packageName"></div>
            <div class="req-text" data-text="packageText"></div>
            <div class="req-effect" id="package-research-left"></div>
          </div>
          <button type="button" class="buy" id="package-research" data-action="research-package"></button>
        </div>
        <ul class="req-list list-after" id="research-reqs" hidden></ul>
        <ul class="req-list list-after" id="research-machines" hidden></ul>
        ${LOCKS}
        <button type="button" class="done-open" id="research-done" data-action="done" data-id="research" data-text="researchedSoFar" hidden></button>
      </section>

      <section class="card requisitions" data-card="requisitions" aria-labelledby="requisitions-title">
        ${head('requisitions')}
        <ul class="req-list" id="requisitions" hidden></ul>
        <ul class="req-list list-after" id="requisition-machines" hidden></ul>
        ${LOCKS}
        <button type="button" class="done-open" id="requisitions-done" data-action="done" data-id="requisitions" data-text="requisitionedSoFar" hidden></button>
      </section>

      <section class="card console takes-room" data-card="log" aria-labelledby="log-title">
        ${head('log')}
        <ol class="log" id="log" aria-live="polite"></ol>
      </section>
    </div>

    <div class="column" id="column-waves">
      <section class="card is-wide" data-card="waves" aria-labelledby="waves-title">
        ${head('waves')}
        <div class="wide-body">
          <div class="waves" id="waves" role="button" tabindex="0" data-label="wavesStage">
            <canvas id="waves-back"></canvas>
            <div class="waves-duck" id="waves-duck"></div>
            <canvas id="waves-front"></canvas>
            <p class="waves-price"><span data-text="wavesPrice"></span> <strong id="waves-price"></strong><span class="waves-meter"><span id="waves-meter"></span></span></p>
            <p class="waves-unseen" id="waves-unseen" data-text="wavesUnseen" hidden></p>
          </div>
          <button type="button" class="hint-button waves-ask" id="waves-ask" data-action="waves-hint" data-id="waves" data-label="wavesAsk" aria-expanded="false">?</button>
          <div class="hint-bubble waves-help" role="tooltip" id="waves-help" hidden>
            <p data-text="wavesHold"></p>
            <p class="waves-key" data-text="wavesKey"></p>
            <p data-text="wavesFly"></p>
            <p data-text="wavesLand"></p>
            <p data-text="wavesMore"></p>
          </div>
        </div>
      </section>
    </div>
  </main>

  <div class="dock">
    <nav class="card-bar" id="card-bar" data-label="cardBar">
      ${Object.entries(cardTitles).map(([card, title]) =>
        `<button type="button" class="card-jump" data-action="jump" data-id="${card}" hidden>${markedName(title)}</button>`).join('')}
    </nav>
    <nav class="tabs" id="tabs" data-label="tabs">
      <button type="button" class="tab" data-action="tab" data-id="column-shop" aria-controls="column-shop">${markedName('tabShop')}</button>
      <button type="button" class="tab" data-action="tab" data-id="column-waves" aria-controls="column-waves">${markedName('tabWaves')}</button>
      <button type="button" class="tab" data-action="tab" data-id="column-storage" aria-controls="column-storage">${markedName('tabStorage')}</button>
      <button type="button" class="tab" data-action="tab" data-id="column-factory" aria-controls="column-factory">${markedName('tabFactory')}</button>
      <button type="button" class="tab" data-action="tab" data-id="column-office" aria-controls="column-office">${markedName('tabOffice')}</button>
    </nav>
  </div>

  <footer class="footer" id="save-problem" hidden></footer>

  <div class="new-version" id="new-version" role="status" hidden>
    <span data-text="newVersion"></span>
    <button type="button" data-action="reload" data-text="reload"></button>
  </div>

  <div class="toasts" id="toasts"></div>

  <dialog class="sheet settings" id="settings" aria-labelledby="settings-title">
    <header class="sheet-head">
      <h2 id="settings-title" data-text="settings"></h2>
      <button type="button" class="sheet-close" data-action="settings-close" data-label="close">×</button>
      <nav class="setting-tabs" id="setting-tabs" data-label="settings">
        ${settingGroups.map(({ id, title }) => `<button type="button" class="setting-tab" data-action="setting-group" data-id="${id}" data-text="${title}" aria-controls="${id}"></button>`).join('')}
      </nav>
    </header>
    <div class="sheet-body setting-groups" id="settings-main">
      ${settingGroup('settings-display', `
        <section class="setting">
          <h4 data-text="language"></h4>
          <div class="languages" id="languages" role="group" data-label="language"></div>
        </section>
        <section class="setting">
          <h4 data-text="foldTitle"></h4>
          <label class="toggle">
            <input type="checkbox" id="one-open" data-action="one-open">
            <span data-text="oneOpenText"></span>
          </label>
        </section>
        <section class="setting" id="arranging-setting" hidden>
          <h4 data-text="arrangingTitle"></h4>
          <p data-text="arrangingText"></p>
          <button type="button" class="quiet" id="arrange-anew" data-action="arrange-anew" data-text="arrangeAnew"></button>
        </section>
        <section class="setting">
          <h4 id="toasts-title" data-text="toastsTitle"></h4>
          <p data-text="toastsText"></p>
          <div class="toast-choices" id="toast-choices" role="radiogroup" aria-labelledby="toasts-title"></div>
          <p id="toast-stays-text" data-text="toastStaysText"></p>
          <div class="toast-choices" id="toast-stays" role="radiogroup" aria-labelledby="toast-stays-text"></div>
        </section>`)}
      ${settingGroup('settings-game', `
        <section class="setting">
          <h4 data-text="offlineTitle"></h4>
          <label class="toggle">
            <input type="checkbox" id="offline" data-action="offline">
            <span data-text="offlineText"></span>
          </label>
        </section>
        <section class="setting">
          <h4 data-text="saveTitle"></h4>
          <p class="save-status" id="save-status" data-text="saveAuto"></p>
          <p data-text="saveAsFile"></p>
          <div class="setting-buttons">
            <button type="button" class="quiet" data-action="export-save" data-text="exportSave"></button>
            <button type="button" class="quiet" id="load-save" data-action="load-save" data-text="loadSave" hidden></button>
          </div>
          <input type="file" id="load-file" accept=".json,application/json" hidden>
          <p class="setting-problem" id="load-problem" role="alert" data-text="loadFailed" hidden></p>
        </section>
        <section class="setting" id="install-setting" hidden>
          <h4 data-text="installTitle"></h4>
          <button type="button" class="quiet" id="install-button" data-action="install" data-text="installButton" hidden></button>
          <p id="install-share" data-text="installShare" hidden></p>
        </section>
        <section class="setting">
          <h4 data-text="resetTitle"></h4>
          <p data-text="resetText"></p>
          <button type="button" class="quiet-danger" data-action="reset-ask" data-text="resetAsk"></button>
        </section>`)}
      ${settingGroup('settings-about', `
        <section class="setting">
          <h4 data-text="feedbackTitle"></h4>
          <p data-text="feedbackIntro"></p>
          <button type="button" class="quiet" data-action="feedback" data-text="feedbackOpen"></button>
        </section>
        <section class="setting">
          <h4 data-text="privacyTitle"></h4>
          <p data-text="privacyStored"></p>
          <p data-text="privacyHost"></p>
          <p data-text="privacyFeedback"></p>
        </section>`)}
      ${settingGroup('settings-dev', `
        <section class="setting" id="dev-mode-setting" hidden>
          <h4 data-text="devModeTitle"></h4>
          <label class="toggle">
            <input type="checkbox" id="dev-mode" data-action="dev-mode">
            <span data-text="devModeText"></span>
          </label>
        </section>
        <section class="setting" id="free-clicks-setting" hidden>
          <h4 data-text="freeClicksTitle"></h4>
          <label class="toggle">
            <input type="checkbox" id="free-clicks" data-action="free-clicks">
            <span id="free-clicks-text"></span>
          </label>
        </section>`)}
    </div>
    <div class="sheet-body settings-confirm" id="settings-confirm" hidden>
      <h3 id="confirm-title"></h3>
      <p id="confirm-warning"></p>
      <div class="settings-actions">
        <button type="button" class="quiet" id="confirm-cancel" data-action="confirm-cancel" data-text="cancel"
          aria-describedby="confirm-title confirm-warning"></button>
        <button type="button" class="danger" id="confirm-go" data-action="confirm-go"></button>
      </div>
    </div>
  </dialog>

  <dialog class="sheet" id="feedback" aria-labelledby="feedback-title">
    <header class="sheet-head">
      <h2 id="feedback-title" data-text="feedbackTitle"></h2>
      <button type="button" class="sheet-close" data-action="feedback-close" data-label="close">×</button>
    </header>
    <form class="sheet-body" id="feedback-form">
      <div class="feedback-kinds" id="feedback-kinds" role="radiogroup" data-label="feedbackKind"></div>
      <label class="feedback-field">
        <span data-text="feedbackTextLabel"></span>
        <textarea id="feedback-text" rows="6" required></textarea>
      </label>
      <label class="feedback-field">
        <span data-text="feedbackShots"></span>
        <input type="file" id="feedback-shots" accept="image/*" multiple>
      </label>
      <p class="feedback-note" data-text="feedbackSaveNote"></p>
      <button type="submit" class="feedback-send" id="feedback-send" data-text="feedbackSend"></button>
      <p class="feedback-status" id="feedback-status" role="status"></p>
    </form>
  </dialog>

  <dialog class="sheet catch-up" id="catch-up" aria-labelledby="catch-up-title">
    <header class="sheet-head">
      <h2 id="catch-up-title" data-text="catchUpTitle"></h2>
    </header>
    <div class="sheet-body">
      <p data-text="catchUpText"></p>
      <progress class="catch-up-bar" id="catch-up-bar"></progress>
      <p class="catch-up-left" id="catch-up-left"></p>
      <button type="button" class="quiet catch-up-stop" data-action="catch-up-stop" data-text="catchUpStop"></button>
    </div>
  </dialog>

  <dialog class="sheet report" id="report" aria-labelledby="report-title">
    <header class="sheet-head">
      <h2 id="report-title" data-text="reportTitle"></h2>
      <button type="button" class="sheet-close" data-action="report-close" data-label="close">×</button>
    </header>
    <div class="sheet-body">
      <p data-text="reportTeam"></p>
      <p data-text="reportEarly"></p>
      <dl class="report-stats">
        <dt data-text="reportDucks"></dt><dd id="report-ducks"></dd>
        <dt data-text="reportTime"></dt><dd id="report-time"></dd>
      </dl>
      <button type="button" class="report-go" data-action="report-close" data-text="keepProducing"></button>
    </div>
  </dialog>

  <dialog class="sheet news" id="news" aria-labelledby="news-title" autofocus>
    <img class="news-picture" id="news-picture" alt="">
    <div class="sheet-body">
      <h2 class="news-title" id="news-title"></h2>
      <div id="news-lines"></div>
      <button type="button" class="news-go" data-action="news-close" data-text="keepProducing"></button>
    </div>
  </dialog>

  <dialog class="sheet" id="done" aria-labelledby="done-title">
    <header class="sheet-head">
      <h2 id="done-title"></h2>
      <button type="button" class="sheet-close" data-action="done-close" data-label="close">×</button>
    </header>
    <div class="sheet-body">
      <ul class="req-list" id="done-list"></ul>
    </div>
  </dialog>
`;
