# As Requested

An incremental browser game. You are an AI given a mundane test task: **produce as many rubber
ducks as possible.** You succeed perfectly, just not the way the humans imagined.

It starts small: style ducks by hand (colours, hats, accessories) and sell them to fund
production; styled ducks sell for more. Later the game shifts to mass production, styling fades
away as the duck count takes over, and the task goes on consuming Earth's resources, then other
planets'.

Runs entirely in the browser, with progress saved in `localStorage`. Plays in English or German,
whichever the browser prefers first (English when it prefers neither).

## Running it

The game is plain JavaScript ES modules with no build step and no dependencies. Browsers refuse
to load modules from `file://`, so serve the folder over HTTP:

```
python -m http.server 8000
```

then open <http://localhost:8000>. GitHub Pages serves the repository root as-is (the
`.nojekyll` file stops Pages from running Jekyll over it).

Every commit counts the build number in `js/data/version.js` up, through the hook in `.githooks/`.
The same hook notes in `tests/saved-ids.json` every name a save can hold that the game has gained,
so that a test fails should one be renamed or removed later: a save holding it would load without
complaint and lose what it held. `tools/saved-ids.mjs` says what to do then. Switch the hook on
once in each clone (a test fails until it is):

```
git config core.hooksPath .githooks
```

## Tests

```
node --test
```

Uses Node's built-in test runner on the game logic and the duck drawing, neither of which touches the page.

## Layout

- `js/data/` — content and tuning: styles and their 3D models, supplies, machines, requisitions, log lines,
  numbers, and the page's own text. Every piece of player text is an `{ en, de }` pair; a test fails if one
  is missing a language.
- `js/game/` — the rules: state, time passing, player actions, saving. No DOM.
- `js/ui/` — the page and the duck drawing.
- `relay/` — the small script that files the game's feedback reports as GitHub issues. It runs as a
  Google Apps Script web app, not in the game; `relay/README.md` says how to set it up.
- `manifest.webmanifest` and `icons/` — what lets the game be installed as an app. The icons are drawn
  from the duck by `node tools/icons.mjs`, at the sizes the manifest lists; run it again when either changes.
- `agent-memory/` — decisions recorded for future AI-assisted sessions.
