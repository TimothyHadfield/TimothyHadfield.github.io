# Game hub: progress

## START HERE
Read `CLAUDE.md`, then this file. Last updated 2027-01-01.

**2027-01-01: profile kit 2.5.2** (`profile.js`, `?v=2.5.2`), file swapped only; nothing on the page changed.

**2026-12-31: one tap opens the game.** Tim: "if you click a game, it brings you straight to the game, you don't have to click "open" for a second time." Cards are plain links again (middle-click and long-press work). The details (description, ways to play, tags, Star, Open) moved behind a small **i**, top left of each picture, same round chip as the star, 44 px, on Continue tiles too. Back from a game returns to the same card at the same height with the same search and category, even when Continue got a new row meanwhile (`history.state.at`, `comeBack()`). Checks in `tests/page.test.mjs`, seen failing on the old page. Verified 2026-12-31 on a GitHub Windows runner (laptop out of memory): the whole page test passed twice at phone and laptop width. "Me tab ... Back returns to Games" failed once on the overloaded laptop (fixed 300 ms waits); it passed in all four runner runs, new page and old, so it is taken as timing, not a bug. The manager chose to keep the i; Tim hasn't commented on it. NOT verified: a real iPhone (long-press, the feel of the i).

**2026-12-30 (night): Venture Lab is now called Lost Cities** (Tim: "Also, could you rename venture to lost cities?"): card, README and its two pictures. The address `/venture-lab/` and file names stay; searching "venture" still finds it (`data-k`).

**2026-12-30 (night): a friend's row no longer says "No games yet" beside "You 1–0".** That line is the friend's own top 3 games from what their Hub last uploaded (`summaries/{uid}`, written only when they open Friends here), so it can be missing or old. It is left out when there is a game between you. Check: `node --test tests/friendrow.test.mjs` (2 failed on the old page).

**2026-12-30 (last): friend ratings, slice 5.** Checkers, Stratego and Battleship have them too (nothing to change here); kit 2.4.2 (`?v=2.4.2`: Back works in laptop Chrome and closes the kit's own box). The whole plan is built.

**2026-12-30 (evening): friend ratings, slice 4: the friend rating.** Kit 2.4.0 (`?v=2.4.0`; 2.3.0 = the phone's Back closes My stats). The leaderboard's game picker also lists "Connect Four (friends)" for every game someone has a friend rating in (you + friends, rating then W–L, "?" under 10 games). It comes from `Profile.match.ratings()`; `summaries/{uid}.games[g]` got `fr, fn, fw, fl` so friends can see each other's. The rating against the computer is untouched.

**2026-12-30 (later): friend ratings, slice 3: head-to-head.** Kit 2.2.0 (`?v=2.2.0`). Friends tab: each friend's row ends with "You 1–0", its open list starts with "Connect Four, you vs Sam 1–0". Numbers come from `Profile.match.vs(uid)` (the shared `matches` docs, read by `Profile.cloud.syncAll()`). Real two-browser proof: `_online/test/match.browsers.mjs`.

**2026-12-30: fixes from a new-user test.** (1) **Back closes a card's details** instead of leaving the Hub: `openInfo()` adds a history entry `{info: <card link>}` and `infoSync()` makes the pop-up follow the entry (Back, Forward, reload, coming back from a game); closing it any other way steps that entry back. (2) **Ways to play** (`data-f`) corrected from each game's own modes: Bottle Pour, Poison Pick and Bank (its online rooms were missing too) = computer, online, one phone; Don't Say the Same Word, One Word Hints, Word Ladder = online, one phone. (3) **Other names** in `data-k`: poker, yahtzee, othello, cluedo, lost cities, draughts, settlers, 4 in a row, seven (wonders), solo (Word Ladder). (4) **A search looks in every category:** typing switches the lit category off; tapping one after typing still narrows the results. Checks are in `tests/page.test.mjs`. Not changed (Tim's): the details pictures of Bottle Pour and Poison Pick are laptop screenshots, small on a phone.

**2026-12-30: friend ratings, slice 1** (phase 4 of `docs/friends-elo-plan.md`). `makeCode()` now looks at the profile before picking another code when its write is refused (Safari can send one write twice), and the kit is 2.1.1 (same fix for the first profile). Check: `node --test tests/code.test.mjs` (seen failing on the old page).

**2026-12-21: covers and a slimmer header (branch `covers`).** Tim: the Hub "improved since the last change, but can still get much better", then go on the ideas given to him. Phone: one-line title, no paragraph, chips in one row, so 6 games show before scrolling. Laptop: 1240 px wide, 6 cards a row, one-line header. Every card has a drawn cover (`img/covers/`, rules in CLAUDE.md) instead of a screenshot; the screenshots stay in the details pop-up. The icon pill on cards became words ("Computer · Online · Table"). **His calls, not yet asked:** each game's object and colour, the shortened laptop sentence, his name gone from the header.

**2026-12-18 (later): step 3 — sign-in on the Hub + Friends (phase 3a of `docs/friends-elo-plan.md`).** Tim: "more account-based ... making friends ... elos to certain games", then "alright do you recommended order". Built: `profile.js` = kit **2.1.0** (byte copy, `?v=2.1.0`). **Me**: one sign-in line in `#me-account` (signed out: "Sign in with Google · Back up every game, see friends"; signed in: picture, name, "Backed up", Sign out); each visit runs `Profile.cloud.syncAll()`; new **Rating** column (vs the computer levels, from `summary()`, "1213?" = provisional under 10 rated games; on a phone it sits under the name). **Friends tab** (third tab, `#friends`): your 6-letter code + Copy, "Friend's code" + Add, Requests (Accept / Decline; your own: Cancel), Friends (top 3 games with rating + W–L; tap = their last 10 results, Remove behind a confirm), Leaderboard (game picker; you + friends by rating, then wins). Signed out: only the sign-in line. Firestore: `profiles/{uid}.code` + `codes/{CODE}` (made on the first signed-in visit), `summaries/{uid}` (written each visit, skipped when unchanged: localStorage `hub:friends:sent`), `friendships/{a_b}`; rules = `_online` block 11 (deployed). The SDK loads only for a browser that signed in before (`pfcloud.on`) or when Me / Friends opens. Tests: `tests/friends.emu.mjs` (two users + an outsider on the emulators, run from `_online`), page + stats tests cover the third tab. **Next (plan phase 4, own plan step):** Elo vs people, head-to-head, invites.

**2026-12-18: redesign step 1 of Tim's plan** (Tim: "make the layout of the board and card games menu and whatnot a lot better ... no pictures or anything like that ... more account-based ... making friends ... elos", then "alright do you recommended order"). Done: picture cards (tap = details pop-up with description, icons in words, tags, Star, Open), Continue row (2 last played + starred), tabs Games · Me (bottom bar on phone), category chips now filter, small icons instead of word tags, My stats moved into Me (totals, streaks, trend arrows, games-per-week chart, Export/Import). **Next steps (manager's order):** 2) Google sign-in + cloud backup in the `_profile` kit, button goes in `#me-account`; later Friends tab, Elo.

**2026-12-15:** the portfolio manager added five cards for new sites: Yacht (Dice), Score Pad (first card under Card games), Reversi, Backgammon and Mancala (Classic). README has a row and a 1000×625 picture for each (laptop-width shots of the live sites, made with phone-view `--desktop` and resized) and now says 38. All five sites and repos returned 200. **Tim's calls, not yet asked:** each new card's wording and icon (⛵ 📝 ⚫ 🎲 🫘), and Score Pad's place.

## Goal right now
Keep the hub's links to every game working. No feature work is open.

## Status
| Area | State |
|---|---|
| Landing page (`index.html`) | Live, 46 game cards in 6 categories |
| Search (2026-11-06) | Filters cards by title, text, tags and `data-k` keywords |
| Favorites (2026-11-30) | Tim: "allow the user to favorite specific games so they show up at the top every time and you can quickly find them." A star on every card (44 px, top right); since 2026-12-18 starred games show in the Continue row (after the last played), in the order starred, and also stay in their own section; saved per browser (localStorage `hub:favorites:v1`); search covers favorites; cards slide to their new places (off under reduced motion) |
| Compact look (2026-12-01) | Icon beside the name, shorter cards, sticky search bar with section chips; phone cards are tightened by spacing only and always show the full description and tags (Tim dislikes text cut off with "…"); icons share one width. Card facts corrected from the live games. "holdem" finds Hold'em; favorites changed in another tab are kept |
| My stats (2026-12-14) | Tim: "I want to start being able to record data accross games". A "My stats" chip opens a panel: per game played / won % / challenge won %, newest first, a total row, Export / Import of every game at once; a row opens that game's stats. Reads what the games store on this same address; this device only |
| Redesign step 1 (2026-12-18) | Live. Page length, fresh visitor: phone 393 px 7625 → 4207, laptop 1440 px 4981 → 2624 (measured). Tests count cards from the HTML |
| README showcase | Old (screenshots from the 7-card page; not updated for search, favorites or the new games) |
| Tests | `tests/page.test.mjs` |
| Site icon (2026-10-17) | `icon.svg` (blue die on dark) + `apple-touch-icon.png` 180 px |

## Authorized next steps
None.

## Open for Tim (told to him 2026-11-30)
- Favorites choices he didn't specify: an outline star that fills gold; the section is called "Favorites"; a starred game leaves its category (it is not shown twice); order = the order starred; saved on that device only (his phone and laptop keep separate lists; syncing would need accounts).

- Redesign choices he didn't specify (2026-12-18, listed to the manager): (changed 2026-12-31 on his word: a tap now opens the game); a starred game now stays in its section too (it no longer leaves it); Continue = 2 last played then starred; chips filter instead of jumping, no "All" chip; emoji only in the pop-up; icon set (chip, globe, phone, table) and which games get which; card names under the picture; 16:9 crop; Me = 4 totals + table + games-per-week chart; streak shown as W3 / L2; trend arrow at ≥90 % sure; on phone, Challenge sits under the game name.

## Standing instructions
- None recorded from Tim specific to this repo. Global rules in `~/.claude/CLAUDE.md` apply.

## Traps
- This is the root Pages site; every other project lives at `/<repo>/` under it. See CLAUDE.md.
- Friends reuse the kit's Firebase app ("game-profile") by importing the same SDK files: `CDN` in index.html must equal the kit's `FB_CDN` (12.16.0). If the kit bumps its Firebase version, bump `CDN` too, or Friends can't find the app.
- `tests/friends.emu.mjs` on WebKit/Windows: the emulator's first answers can pass 10 s (the test warms it up) and its write stream sometimes needs a retry (60 s timeouts). The kit's first profile write was seen sent twice in WebKit (one refused); the Hub waits for the profile and asks the kit to sync once more.

## NOT verified (friends, 2026-12-18)
- The Google popup on a real iPhone, and real accounts (only made-up emulator users were used).
- Two real phones becoming friends on the live site.
- Favorites are keyed by the card's `href`. Changing a game's link drops it from people's favorites (the old link stays in their list and is ignored).

## Decisions
- 2026-11-30: Favorites in localStorage, not an account: the hub has no backend, and $0.
- 2026-10-16: Bug sweep (claude/sweep-1016). No defects found; links, console, overflow
  checked at 393px and 1440px. Handoff files (CLAUDE.md, progress.md) added.

## NOT verified
- Real iPhone rendering (only WebKit simulation), including the star's tap feel, the bottom tab bar with the home indicator (safe-area), and the bottom-sheet pop-up.

## Rejected / parked
- (none)
