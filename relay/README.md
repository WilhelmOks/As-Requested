# Feedback relay

The game's feedback form sends each report here; `feedback-worker.js` files it as an issue in a
private GitHub repository, with the player's screenshots and save stored as files beside it. It
runs on Cloudflare Workers because filing an issue takes a GitHub key, and the game's page cannot
keep one secret.

It is set up once, by hand. Nothing in the game's own folder is deployed to Cloudflare.

## 1. The repository reports go to

Create a **private** repository on GitHub for the reports, with a README so that it has a branch
to store files on. Its default labels include `bug` and `enhancement`, which the worker files
bugs and ideas under.

## 2. A key for the worker

On GitHub: *Settings → Developer settings → Personal access tokens → Fine-grained tokens →
Generate new token*.

- **Repository access:** only the reports repository.
- **Permissions:** *Issues* read and write, *Contents* read and write.

When the token runs out, sending fails in the game with GitHub's own words for it ("Bad
credentials"); a new token goes in as in step 3.

## 3. The worker

On Cloudflare: create a Worker from the "Hello World" starter, open its code, replace it with the
whole of `feedback-worker.js`, and deploy. Then, under the worker's *Settings → Variables and
Secrets*, add:

| Name | Type | Value |
|---|---|---|
| `REPO` | Text | the reports repository, as `owner/name` |
| `ALLOWED_ORIGIN` | Text | `https://wilhelmoks.github.io`: where the game is served from, without any path |
| `GITHUB_TOKEN` | Secret | the token from step 2 |

The worker refuses reports from anywhere but `ALLOWED_ORIGIN`, so a copy of the game served
elsewhere, such as on `localhost`, cannot send any.

## 4. The game

Put the worker's address (`https://….workers.dev`) into `relayUrl` in `js/data/feedback.js`, then
commit and push. Until it is there, sending from the game fails saying so.

When `feedback-worker.js` changes, paste it into the worker again.
