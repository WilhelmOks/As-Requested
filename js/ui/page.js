// The page's markup. It lives with the scripts rather than in index.html because a reload
// fetches index.html afresh but may take the scripts from the browser's cache, for as long as
// the host lets it keep them. Markup in index.html could then be newer than the scripts that
// fill it, and an element they look for would be missing. Kept here, the markup is always as
// old as the scripts.
//
// `data-text` names the text.js entry an element shows, `data-label` its accessible name.

export const pageMarkup = `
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
    </div>
  </header>

  <main class="board">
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
      <p class="bench-note" id="bench-extras"></p>
    </section>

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
            <button type="button" class="price-step" id="price-down" data-action="price-down" data-label="priceDown">−</button>
            <span class="price-value" id="price"></span>
            <button type="button" class="price-step" id="price-up" data-action="price-up" data-label="priceUp">+</button>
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
    <div class="languages" id="languages" role="group" data-label="language"></div>
    <button type="button" class="reset" id="reset" data-action="reset" data-text="reset"></button>
  </footer>
`;
