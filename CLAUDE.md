# our-night

A date-night site for Layth and Yara (night of 2026-12-04). Both phones are in one shared room: whatever one taps, the other sees. Plain HTML, CSS and JS, no build step.

## Policy

- Work on `main`. Commit and push to `main`; there are no branches. Never force-push.
- Two deploy paths:
  - **Site:** pushing to `main` is the deploy. GitHub Pages serves the repo root at https://laythayache.github.io/our-night/.
  - **Relay (`worker/`):** deployed by hand with `npx wrangler deploy` from `worker/`, on Layth's Cloudflare account `40220d605cd89e6a1ae98b129c6bb0c0`, at https://our-night-relay.laythayache5.workers.dev. Run wrangler with `CLOUDFLARE_API_TOKEN` unset (`env -u CLOUDFLARE_API_TOKEN ...`): the machine token can't manage Workers, so wrangler's OAuth login is used instead.
- The repo is public (approved by Layth 2026-12-04). Nothing private goes in it. The room key is a Worker secret (`ROOM_KEY`) and lives only in the link Layth sends. It never goes in the repo.

## How it fits together

- `sync.js`: the shared room. `room.get/set/watch` hold shared state, `room.send/on` carry one-off events, and presence tracks who is connected. Test modes:
  - `?local=1&as=layth|yara`: two tabs talk over BroadcastChannel, no server needed.
  - `?relay=ws://127.0.0.1:8787/room`: use a relay on this PC (`wrangler dev`, with the key in `worker/.dev.vars`).
- `app.js`: shared navigation (the `screen` key), the waiting room, question cards, This or That, the wheel, drawing, and the finale. Yara answers the finale; Layth watches it live.
- `games/boards.js`: Four in a row, Tic-tac-toe, Dots and boxes. `games/duels.js`: Rock paper scissors, Mind sync.
- `worker/src/index.js`: one Durable Object room. It stores state, broadcasts every change to both phones, and refuses connections that don't carry the right key.
- `?reset=1` (with a valid key) wipes the whole room for both phones.

All the wording lives at the top of `app.js`. The letter is in `index.html`.
