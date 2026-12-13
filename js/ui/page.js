// The page's markup. It lives with the scripts rather than in index.html because a reload
// fetches index.html afresh but may take the scripts from the browser's cache, for as long as
// the host lets it keep them. Markup in index.html could then be newer than the scripts that
// fill it, and an element they look for would be missing. Kept here, the markup is always as
// old as the scripts.
//
// `data-text` names the text.js entry an element shows, `data-label` its accessible name.

/**
 * A sign drawn as strokes through its own middle, so it sits in the middle of its button; a
 * font's minus and plus sit on its line of text instead.
 * @param {string} path
 */
const sign = path => `<svg class="sign" viewBox="-6 -6 12 12" aria-hidden="true"><path d="${path}"/></svg>`;
const MINUS = sign('M-5 0H5');
const PLUS = sign('M-5 0H5M0 -5V5');

/** A cog: teeth all the way round a ring. */
const GEAR = `<svg class="gear" viewBox="-12 -12 24 24" aria-hidden="true">
  <circle r="5.5" fill="none" stroke="currentColor" stroke-width="4"/>
  ${[0, 45, 90, 135, 180, 225, 270, 315].map(deg =>
    `<rect x="-2.2" y="-11" width="4.4" height="5" rx="1" fill="currentColor" transform="rotate(${deg})"/>`).join('')}
</svg>`;

export const pageMarkup = `
  <p class="dev-warning" id="dev-warning" data-text="devWarning" hidden></p>

  <header class="masthead">
    <div class="masthead-inner">
      <div class="brand">
        <h1 class="brand-mark">As Requested</h1>
        <p class="brand-task"><span class="brand-task-id" data-text="taskId"></span> <span id="task-quote"></span></p>
      </div>
      <div class="tally" aria-live="off">
        <span class="tally-number" id="ducks-made">0</span>
        <span class="tally-label" data-text="tallyLabel"></span>
        <span class="tally-sub" id="styled-made"></span>
      </div>
      <button type="button" class="settings-open" data-action="settings" data-label="settings">${GEAR}</button>
    </div>
  </header>

  <main class="board">
    <div class="column">
      <section class="card bench" aria-labelledby="bench-title">
        <header class="card-head">
          <h2 id="bench-title" data-text="benchTitle"></h2>
        </header>
        <div class="bench-stage" id="bench-stage"></div>
        <div class="pickers" id="pickers"></div>
        <button type="button" class="ship" id="ship" data-action="ship">
          <span class="ship-label" id="ship-label"></span>
          <span class="ship-price" id="ship-price"></span>
        </button>
        <p class="bench-note" id="bench-note"></p>
      </section>

      <section class="card materials" id="materials-card" aria-labelledby="materials-title" hidden>
        <header class="card-head"><h2 id="materials-title" data-text="materialsTitle"></h2></header>
        <div id="materials"></div>
      </section>
    </div>

    <div class="column">
      <section class="card shop" aria-labelledby="shop-title">
        <header class="card-head"><h2 id="shop-title" data-text="shopTitle"></h2></header>
        <div class="funds">
          <span class="funds-label" data-text="funds"></span>
          <span class="funds-value" id="funds"></span>
          <span class="floaters" id="floaters" aria-hidden="true"></span>
        </div>
        <div class="price">
          <div class="price-label"><span data-text="price"></span> <span class="price-hint" data-text="priceHint"></span></div>
          <div class="price-dial">
            <button type="button" class="price-step" id="price-down" data-action="price-down" data-label="priceDown">${MINUS}</button>
            <span class="price-value" id="price"></span>
            <button type="button" class="price-step" id="price-up" data-action="price-up" data-label="priceUp">${PLUS}</button>
          </div>
        </div>
        <dl class="stats">
          <div><dt data-text="buyers"></dt><dd id="demand"></dd></div>
          <div><dt data-text="fairPrice"></dt><dd id="fair-price"></dd></div>
          <div><dt data-text="sold"></dt><dd id="sold"></dd></div>
        </dl>
        <div class="shelf">
          <div class="shelf-row" id="shelf"></div>
          <div class="shelf-plank"></div>
          <div class="crate" id="crate"></div>
        </div>
      </section>

      <section class="card supplies" aria-labelledby="supplies-title">
        <header class="card-head"><h2 id="supplies-title" data-text="suppliesTitle"></h2></header>
        <div id="supplies"></div>
      </section>

      <section class="card machines" id="machines-card" aria-labelledby="machines-title" hidden>
        <header class="card-head"><h2 id="machines-title" data-text="machinesTitle"></h2></header>
        <div id="machines"></div>
      </section>
    </div>

    <div class="column">
      <section class="card research" aria-labelledby="research-title">
        <header class="card-head"><h2 id="research-title" data-text="researchTitle"></h2></header>
        <div class="req">
          <div class="req-main">
            <div class="req-name" data-text="researchName"></div>
            <div class="req-text" data-text="researchText"></div>
            <div class="req-effect" id="research-left"></div>
          </div>
          <button type="button" class="buy" id="research" data-action="research"></button>
        </div>
        <ul class="req-list research-list" id="research-machines" hidden></ul>
        <ul class="req-list research-list" id="research-reqs" hidden></ul>
      </section>

      <section class="card requisitions" aria-labelledby="req-title">
        <header class="card-head"><h2 id="req-title" data-text="requisitionsTitle"></h2></header>
        <ul class="req-list" id="requisitions"></ul>
      </section>

      <section class="card console" aria-labelledby="log-title">
        <header class="card-head"><h2 id="log-title" data-text="logTitle"></h2></header>
        <ol class="log" id="log" aria-live="polite"></ol>
      </section>
    </div>
  </main>

  <footer class="footer">
    <span class="save-status" id="save-status" data-text="saveAuto"></span>
  </footer>

  <dialog class="settings" id="settings" aria-labelledby="settings-title">
    <header class="settings-head">
      <h2 id="settings-title" data-text="settings"></h2>
      <button type="button" class="settings-close" data-action="settings-close" data-label="close">×</button>
    </header>
    <div class="settings-body" id="settings-main">
      <section class="setting">
        <h3 data-text="language"></h3>
        <div class="languages" id="languages" role="group" data-label="language"></div>
      </section>
      <section class="setting" id="dev-mode-setting" hidden>
        <h3 data-text="devModeTitle"></h3>
        <label class="toggle">
          <input type="checkbox" id="dev-mode" data-action="dev-mode">
          <span data-text="devModeText"></span>
        </label>
      </section>
      <section class="setting">
        <h3 data-text="resetTitle"></h3>
        <p data-text="resetText"></p>
        <button type="button" class="quiet-danger" data-action="reset-ask" data-text="resetAsk"></button>
      </section>
    </div>
    <div class="settings-body settings-confirm" id="settings-confirm" hidden>
      <h3 id="reset-confirm-title" data-text="resetConfirmTitle"></h3>
      <p id="reset-warning" data-text="resetWarning"></p>
      <div class="settings-actions">
        <button type="button" class="quiet" id="reset-cancel" data-action="reset-cancel" data-text="cancel"
          aria-describedby="reset-confirm-title reset-warning"></button>
        <button type="button" class="danger" data-action="reset" data-text="resetConfirm"></button>
      </div>
    </div>
  </dialog>
`;
