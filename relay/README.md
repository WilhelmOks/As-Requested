# Feedback relay

The game's feedback form sends each report here; `feedback.gs` files it as an issue in a GitHub
repository of its own, with the player's screenshots and save stored as files beside it. It runs
as a Google Apps Script web app because filing an issue takes a GitHub key, and the game's page
cannot keep one secret: the key stays in the script's properties, which only its owner sees.

It is set up once, by hand. Nothing in the game's own folder is deployed to Google.

## 1. The repository reports go to

Create a new **public** repository on GitHub for the reports, with a README so that it has a
branch to store files on. Everything in it can be read by anyone, as the form tells players. Its
default labels include `bug` and `enhancement`, which the script files bugs and ideas under.

## 2. A key for the script

On GitHub: *Settings → Developer settings → Personal access tokens → Fine-grained tokens →
Generate new token*.

- **Expiration:** as long as the test should run, up to a year.
- **Repository access:** only the reports repository.
- **Permissions:** *Issues* read and write, *Contents* read and write.

When the token runs out, sending fails in the game with GitHub's own words for it ("Bad
credentials"); a new token goes in as in step 3.

## 3. The script

At <https://script.google.com>: create a new project, replace its code with the whole of
`feedback.gs`, and save. Then, under *Project Settings → Script Properties*, add:

| Property | Value |
|---|---|
| `REPO` | the reports repository, as `owner/name` |
| `GITHUB_TOKEN` | the token from step 2 |

Then *Deploy → New deployment*, type *Web app*, execute as *Me*, access for *Anyone*, and deploy.
Google asks once to allow the script to reach outside services, and warns that it has not checked
the script; that is the script you just pasted, so allow it. Copy the web app's address
(`https://script.google.com/macros/s/…/exec`).

## 4. The game

Put that address into `relayUrl` in `js/data/feedback.js`, then commit and push. Until it is
there, sending from the game fails saying so.

## When `feedback.gs` changes

Paste it into the project again, then *Deploy → Manage deployments*, edit the web app, choose
*New version*, and deploy. That keeps the address; a *new deployment* would get a new one, which
the game would then need.
