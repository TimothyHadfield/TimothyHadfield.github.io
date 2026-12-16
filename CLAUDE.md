# Game hub (TimothyHadfield.github.io)

Tim's GitHub Pages **root site**: a one-page landing hub that links to his board and card
game projects. Visitors (Tim, friends he plays with) land here and tap through to a game.
Live: https://timothyhadfield.github.io/

Local checkout: `OneDrive\Desktop\my-website\Code Projects\Board and Card Games\Hub`
(the folder name is "Hub", the repo is `TimothyHadfield.github.io`).

## File map
- `index.html`: the whole site. Inline `<style>` (CSS tokens on `:root`, dark only), one inline
  script (search + favorites), no external requests. One `<a class="card">` per game inside a
  `<section class="grid">` per category. The script wraps each card in a `.cell` and adds a star
  button; starred games move into `#fav-grid` ("Favorites") at the top. Favorites are saved in the
  visitor's browser only: localStorage `hub:favorites:v1` = array of card links (no accounts).
- `profile.js`: byte copy of the shared stats kit (`../_profile/profile.js`; never edit it here, re-copy
  and bump `?v=`). Used only by **My stats** (the first chip, shown once a game has been played on this
  device): one row per game, linking to that game's `/?stats`. `SITE` in index.html maps kit game names to
  repos where they differ. Check: `node tests/stats.test.mjs <url> [shots folder]`.
- `README.md`: GitHub showcase (screenshots + table of games with repo and live links).
- `docs/screenshots/desktop.png`, `phone.png`: images used only by the README.
- `progress.md`: handoff notes (state, traps, decisions).

## Games linked (each is its own repo + Pages site at `/<repo>/`)
38 cards in five sections. All links and the README's returned 200, and card facts were checked
against the live games, on 2026-12-01. Five cards were added 2026-12-15 (Yacht, Score Pad,
Backgammon, Reversi, Mancala); their sites and repos returned 200 that day. A broken link counts as a bug in this repo.

## Run locally
`python -m http.server 8113` from the repo root (use the background option), then
`http://localhost:8113/`. No build step, no dependencies.

## Test
`node tests/page.test.mjs http://localhost:8113/ [shots folder]` (WebKit, phone and laptop:
favorites, search, section chips, layout). By hand, with phone-view:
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
Copy an existing `<a class="card">` block (href, emoji, title, description, two tags), and
add a matching row to the README table. Card wording, emoji and tags are Tim's call.

## Traps
- This repo's Pages is the parent path of every other project's site. Renaming or deleting
  a game repo breaks its card here; renaming THIS repo breaks the root domain.
- Do not add a `404.html` casually: a root-site 404 page may also be served for missing
  paths under project sites that have no 404 of their own (reasoned, not tested).
- The README screenshots are static images; update them if the hub's look changes.
- The hub lists board/card games only. Tim's other apps (fitness, school, etc.) are not
  on it; adding them is Tim's decision, not a fix.
