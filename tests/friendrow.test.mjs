// A friend's row on the Friends tab: drawFriends() from index.html, run on made-up friends (no network, no accounts).
//   node --test tests/friendrow.test.mjs        PAGE=<old index.html> to see it fail on the old page
// The small line = the friend's own top games, from what their Hub last uploaded; "You 1–0" = games between you two.
// The upload can be missing or old, so "No games yet" may only show when there is no game between you either.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(process.env.PAGE || new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const src = page.match(/ {4}function drawFriends\(\) \{\n[\s\S]*?\n {4}\}\n/)[0];

function row(summary, vs) {
  const els = {}, $ = id => (els[id] = els[id] || {});
  const none = { w: 0, l: 0, d: 0, games: {} };
  const fr = { code: 'ABCDEF', loaded: true, me: { uid: 'me' }, sums: summary ? { sam: { name: 'Sam', d: summary } } : {}, list: [{ id: 'me_sam', other: 'sam', by: 'me', status: 'accepted' }] };
  const P = { match: { vs: () => vs || none } };
  new Function('$', 'fr', 'P', 'who', 'avatar', 'esc', 'gameName', 'rateTxt', 'wl', 'ago', 'drawBoard', src + '\ndrawFriends();')(
    $, fr, P, u => ({ name: (fr.sums[u] || {}).name || 'Player' }), () => '', String, g => g, r => String(r), x => x.w + '–' + x.x, () => 'today', () => {});
  const h = els['fr-list'].innerHTML;
  return { html: h, small: (h.match(/<small>(.*?)<\/small>/) || [])[1] || '', vs: (h.match(/fr-vs">(.*?)</) || [])[1] || '' };
}
const games = { g: [{ g: 'Chess', p: 5, w: 3, x: 2, r: null, n: 0 }], rc: [] }, won = { w: 1, l: 0, d: 0, games: { Stratego: { w: 1, l: 0, d: 0 } } };

test('a friend with games: their games', () => { const r = row(games); assert.equal(r.small, 'Chess 3–2'); assert.equal(r.vs, ''); });
test('a friend with games, and one between you: both', () => { const r = row(games, won); assert.equal(r.small, 'Chess 3–2'); assert.equal(r.vs, 'You 1–0'); });
test('a friend without any games: "No games yet"', () => { assert.equal(row({ g: [], rc: [] }).small, 'No games yet'); assert.equal(row(null).small, 'No games yet'); });
test('only games between you (nothing uploaded, or an old empty upload): never "No games yet"', () => {
  for (const s of [null, { g: [], rc: [] }]) { const r = row(s, won); assert.equal(r.vs, 'You 1–0'); assert.doesNotMatch(r.html, /No games yet|<small><\/small>/); assert.match(r.html, /Stratego, you vs/); }
});
test('only a draw between you: never "No games yet"', () => { assert.doesNotMatch(row(null, { w: 0, l: 0, d: 1, games: {} }).html, /No games yet/); });
