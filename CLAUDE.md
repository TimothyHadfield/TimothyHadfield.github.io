# Game hub (TimothyHadfield.github.io)

Tim's GitHub Pages **root site**: a one-page landing hub that links to his board and card
game projects. Visitors (Tim, friends he plays with) land here and tap through to a game.
Live: https://timothyhadfield.github.io/

Local checkout: `OneDrive\Desktop\my-website\Code Projects\Board and Card Games\Hub`
(the folder name is "Hub", the repo is `TimothyHadfield.github.io`).

## File map
- `index.html`: the whole site. Inline `<style>` (CSS tokens on `:root`, dark only), one inline
  script, no external requests. Three tabs: **Games** (default), **Me** (`#me`) and **Friends** (`#friends`); on a phone the tabs
  are a bar at the bottom. One `<a class="card">` per game inside a `<section class="grid">` per
  category; each card has `<img class="pic">` = its cover, `data-f` = what it can do, shown as one line of
  short words under the name (`WORD`) and as icons + words in the pop-up (`FEAT`) (`cpu` vs computer, `net` online, `phone` one phone, `table` real-table
  helper; Tim's call, set from each card's own text), and its description + tags, which show only in
  the details pop-up (`#info`). **A tap on a card opens the game** (a plain link, 2026-12-31); the small **i**
  (`.more`, top left of the picture, on Continue tiles too) opens the details. Opening a game notes the search,
  category and the card's place in `history.state.at`, and `comeBack()` restores them on Back.
  The script wraps each card in a `.cell` with a star and the i.
  **Continue** (`#continue`) = the 2 games last played on this device, then the starred ones; a
  starred game also stays in its own section. Favorites: localStorage `hub:favorites:v1` = array of
  card links. Category chips filter (tap again for all).
- `img/covers/<repo>.svg` (2026-12-21): the cover on every card, Continue tile included. 480×300 viewBox, ≤ 6 KB,
  hand-drawn flat shapes: one background colour for that game (different from its neighbours), the pale circle,
  one big object about 70% high, a blurred copy as its shadow. No text, no logos. Cards crop it to 16:9 (15 px off the
  top and bottom); the star sits top right (keep x > 365, y < 125 empty) and the i top left (x < 115, y < 125).
- `img/games/<repo>.jpg`: 480×300 screenshot (≤ 40 KB) shown only in the details pop-up, made from
  `docs/screenshots/games/` with PIL. A card without one has `data-noshot` on its `<img>`: its pop-up shows the cover.
- `profile.js`: byte copy of the shared stats kit (`../_profile/profile.js`; never edit it here, re-copy
  and bump `?v=`). Used by Continue (last played) and the **Me** tab: totals, per-game rows linking to
  that game's `/?stats`, streaks, a games-per-week chart, Export / Import. `SLUG` in index.html maps kit
  game names to repos where they differ. `#me-account` = the Google sign-in line (kit 2.1 `Profile.cloud`),
  plus a Rating column. Check: `node tests/stats.test.mjs <url> [shots folder]`.
  **Friends** tab (`#friends`, 2026-12-18): friend codes, requests, friends' top games, leaderboard, on
  Firestore th-board-games (rules: `_online/firestore.rules` block 11). Check (from the `_online` folder):
  `firebase emulators:exec --only firestore,auth --project th-board-games "node <hub>/tests/friends.emu.mjs [shots]"`.
- `README.md`: GitHub showcase (screenshots + table of games with repo and live links).
- `docs/screenshots/desktop.png`, `phone.png`: images used only by the README.
- `progress.md`: handoff notes (state, traps, decisions).

## Games linked (each is its own repo + Pages site at `/<repo>/`)
46 cards in six sections. All links and the README's returned 200, and card facts were checked
against the live games, on 2026-12-01. Five cards were added 2026-12-15 (Yacht, Score Pad,
Backgammon, Reversi, Mancala); their sites and repos returned 200 that day. A broken link counts as a bug in this repo.

## Run locally
`python -m http.server 8113` from the repo root (use the background option), then
`http://localhost:8113/`. No build step, no dependencies.

## Test
`node tests/page.test.mjs http://localhost:8113/ [shots folder]` (WebKit, phone and laptop:
covers, 6 games on the first phone screen, details pop-up, Continue, favorites, search, chips, tabs, layout at 320/393/1440). Both
tests count the cards from the served HTML, so adding a game needs no test change. By hand, with phone-view:
- `node ~/.claude/tools/phone-view.mjs http://localhost:8113/ --out shot.png` (+ `--desktop`)
- Check: no console errors, no horizontal overflow at 393px, every card link resolves.
- Favorites check (seen failing on the page before the feature, 2026-11-30): with phone-view,
  `--do "click:#fav-grid ~ .grid .cell:nth-child(3) .fav"` then `--eval` that `#fav-grid` holds
  that game, `#fav-title` is shown, and `localStorage['hub:favorites:v1']` holds its link; and a
  load with `--local 'hub:favorites:v1=["https://timothyhadfield.github.io/risk/"]'` shows
  Favorites first. Unstarring must put the card back in its own place.
- Link check: HEAD request each `https://timothyhadfield.github.io/<repo>/` and
  `https://github.com/TimothyHadfield/<repo>`; expect 200.

## Deploy
Push to `main` -> GitHub Pages serves the repo root as `https://timothyhadfield.github.io/`.
Check with `python ~/.claude/hooks/live-check.py "<checkout>"`.

## Adding a game
Copy an existing `<a class="card">` block (href, `data-f`, picture, emoji, title, description, two
tags), draw `img/covers/<repo>.svg` (copy the frame of an existing one),
add `img/games/<repo>.jpg` (480×300, ≤ 40 KB; or put `data-noshot` on the card's `<img>`), and a matching row to the README table.
Card wording, emoji, icons and tags are Tim's call.

## Traps
- This repo's Pages is the parent path of every other project's site. Renaming or deleting
  a game repo breaks its card here; renaming THIS repo breaks the root domain.
- Do not add a `404.html` casually: a root-site 404 page may also be served for missing
  paths under project sites that have no 404 of their own (reasoned, not tested).
- The README screenshots are static images; update them if the hub's look changes.
- The hub lists board/card games only. Tim's other apps (fitness, school, etc.) are not
  on it; adding them is Tim's decision, not a fix.
