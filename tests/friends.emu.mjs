// Friends on the Hub, headless against the Firebase emulators (Auth + Firestore, with the real th-board-games rules
// from the _online kit). Made-up Google users only (never real accounts): Ann and Ben become friends by code,
// both see each other's games and the leaderboard; Cal can't read Ann's summary, can't forge a friendship, can't
// list codes, and Ann's decline sticks.
//   cd <_online>; firebase emulators:exec --only firestore,auth --project th-board-games "node <hub>/tests/friends.emu.mjs [shots folder]"
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { pathToFileURL, fileURLToPath } from 'node:url';
const pw = (await import(pathToFileURL(homedir() + '/.claude/tools/node_modules/playwright/index.mjs'))).default;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8934, EMU = '127.0.0.1:9190:8090', shots = process.argv[2];
const server = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  const ext = path.extname(f);
  r.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png' }[ext] || 'text/html' }); r.end(fs.readFileSync(f));
}).listen(PORT);
const URL0 = `http://127.0.0.1:${PORT}/?emu=${EMU}`;
let bad = 0;
const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const T = Date.now(), now = Math.floor(T / 1000);
// game logs written the way the kit writes them; rated games carry their rating change (ed) and level (l)
const log = (id, n, rated, ago = 3600) => JSON.stringify({ v: 1, g: Array.from({ length: n }, (_, i) => Object.assign({ i: id + T.toString(36) + i, e: now - ago - (n - 1 - i) * 3600, u: 300, r: i % 3 === 2 ? 'l' : 'w', m: 'computer' }, rated ? { l: 'medium', ed: i % 3 === 2 ? -14 : 9 } : {})) });
const SEED = {
  ann: { 'gamelog:cribbage': log('a', 12, true), 'gamelog:catan': log('b', 4, false, 90000), 'gamelog:backgammon': log('c', 5, true, 200000) },
  ben: { 'gamelog:cribbage': log('d', 4, true), 'gamelog:reversi': log('e', 6, true, 50000) },
  cal: { 'gamelog:cribbage': log('f', 2, true) },
};
const browser = await pw[process.env.ENGINE || 'webkit'].launch(); // ENGINE=chromium|webkit (default: Safari's engine)
const errs = [], browsers = [];
async function person(who, phone) {
  const br = await pw[process.env.ENGINE || 'webkit'].launch(); browsers.push(br); // one browser per person: WebKit on Windows drops emulator streams when contexts share one
  const ctx = await br.newContext(phone ? { ...pw.devices['iPhone 15'], viewport: { width: 393, height: 659 } } : { viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(d => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const k in d) localStorage[k] = d[k]; } }, SEED[who]);
  const p = await ctx.newPage(); p.setDefaultTimeout(60000); // WebKit on Windows sometimes needs a retry of the emulator's write stream (backoff)
  // WebKit logs Firestore channels cut by a reload as "access control checks" (known noise, _online progress.md)
  p.on('pageerror', e => { if (!/Firestore\/(Write|Listen)\/channel.*access control checks/.test(e.message)) errs.push(who + ': ' + e.message); });
  if (process.env.DEBUG) p.on('console', m => console.log('     ' + who + ' ' + m.type() + ': ' + m.text().slice(0, 400)));
  await p.goto(URL0 + '#friends'); await p.waitForFunction(() => window.Profile && Profile.cloud && Profile.cloud.info().ready);
  return p;
}
const code = p => p.textContent('#fr-code');
const loaded = p => p.waitForFunction(() => /^[A-Z]{6}$/.test(document.getElementById('fr-code').textContent) && !/Loading/.test(document.getElementById('fr-list').textContent), null, { timeout: 60000 })
  .catch(async e => { console.log('     state:', JSON.stringify(await p.evaluate(() => ({ code: document.getElementById('fr-code').textContent, list: document.getElementById('fr-list').textContent, info: Profile.cloud.info() })))); throw e; });
const reopen = async p => { await p.reload(); await p.waitForFunction(() => Profile.cloud.user); await loaded(p); };
// the page shows a change at once and the write reaches the server a moment later: reload until the other side sees it
const reopenUntil = async (p, fn) => { for (let i = 0; i < 8; i++) { await reopen(p); if (await p.evaluate(fn)) return true; await p.waitForTimeout(1500); } return false; };
const texts0 = (p, sel) => p.$$eval(sel, l => l.map(x => x.innerText.replace(/\s+/g, ' ').trim()));
// the list may still be redrawing (a sync finishing): wait up to 8 s for rows to show, then read them
const texts = async (p, sel) => { for (let i = 0; i < 40; i++) { const t = await texts0(p, sel); if (t.length && t.every(Boolean)) return t; await p.waitForTimeout(200); } return texts0(p, sel); };
// the emulator's first answers can take over 10 s (cold start), which the SDK counts as offline: warm it up
for (let i = 0; i < 3; i++) await fetch('http://127.0.0.1:8090/v1/projects/th-board-games/databases/(default)/documents/warmup/x').catch(() => {});
try {
  const A = await person('ann', true), B = await person('ben', false), C = await person('cal', false);
  ok(await A.isVisible('#fr-account button[data-a="in"]') && await A.isHidden('#fr-body'), 'signed out: Friends shows only the sign-in line');
  for (const [p, sub, name] of [[A, 'ann', 'Ann Test'], [B, 'ben', 'Ben Test'], [C, 'cal', 'Cal Test']]) await p.evaluate(([s, n]) => Profile.cloud._emuSignIn(s, n), ['emu-' + sub + '-' + T, name]);
  await Promise.all([loaded(A), loaded(B), loaded(C)]);
  const [ca, cb, cc] = [await code(A), await code(B), await code(C)];
  ok(/^[A-HJ-NP-Z]{6}$/.test(ca) && /^[A-HJ-NP-Z]{6}$/.test(cb) && new Set([ca, cb, cc]).size === 3, `each gets a 6-letter code with no I or O: ${ca} ${cb} ${cc}`);
  await reopen(A);
  ok(await code(A) === ca, 'the code stays the same on the next visit');

  // Ann adds Ben's code; Ben accepts
  await A.fill('#fr-in', cb.toLowerCase()); await A.click('#fr-go');
  await A.waitForFunction(() => /Request sent/.test(document.getElementById('fr-msg').textContent) && document.querySelector('#fr-req .fr-row'));
  ok((await texts(A, '#fr-req .fr-row')).join() === 'Ben Request sent Cancel', 'Ann sees her request waiting: ' + (await texts(A, '#fr-req .fr-row')).join());
  await reopenUntil(B, () => !!document.querySelector('#fr-req .fr-row'));
  ok((await texts(B, '#fr-req .fr-row')).join() === 'Ann Wants to be friends Accept Decline', 'Ben sees Ann\'s request with Accept / Decline');
  await B.click('#fr-req button[data-f="accept"]'); await B.waitForFunction(() => /Friend added/.test(document.getElementById('fr-msg').textContent) && /Cribbage/.test(document.getElementById('fr-list').textContent));
  const bl = (await texts(B, '#fr-list summary')).join();
  ok(/^Ann Cribbage 1216 8–4 · Backgammon 1222\? 4–1 · Catan 3–1$/.test(bl), "Ben sees Ann's top games with rating (provisional '?' under 10 rated games) and W–L: " + bl);

  // Cal asks Ann (a request for her to see next to her friend)
  await C.fill('#fr-in', ca); await C.click('#fr-go'); await C.waitForFunction(() => /Request sent/.test(document.getElementById('fr-msg').textContent));
  await reopenUntil(A, () => /Cal/.test(document.getElementById('fr-req').textContent) && /Reversi/.test(document.getElementById('fr-list').textContent));
  ok((await texts(A, '#fr-list summary')).join().startsWith('Ben Reversi 1208? 4–2 · Cribbage 1213? 3–1'), "Ann sees Ben's games: " + (await texts(A, '#fr-list summary')).join());
  const calReq = (await texts(A, '#fr-req .fr-row')).join(' + ');
  ok(calReq === 'Cal Wants to be friends Accept Decline', "Ann sees Cal's request: " + calReq);
  const board = await texts(A, '#fr-board .lb');
  ok(await A.inputValue('#fr-game') === 'cribbage' && board.join(' | ') === '1 Ann (you) 1216 8–4 | 2 Ben 1213? 3–1', 'leaderboard (cribbage): you + friends by rating: ' + board.join(' | '));
  if (shots) { await A.screenshot({ path: `${shots}/friends-393.png` }); await A.evaluate(() => scrollTo(0, document.body.scrollHeight)); await A.screenshot({ path: `${shots}/leaderboard-393.png` }); }
  await A.click('#fr-list summary'); await A.waitForTimeout(200);
  ok((await texts(A, '#fr-list details[open] .fr-last li')).length === 10, "a tap on a friend shows their last 10 results");
  await A.click('#fr-list summary');
  await B.selectOption('#fr-game', 'backgammon'); await B.waitForTimeout(100);
  ok((await texts(B, '#fr-board .lb')).join(' | ') === '1 Ann 1222? 4–1', 'picking another game changes the board');
  await reopen(B);
  if (shots) await B.screenshot({ path: `${shots}/friends-1440.png` });

  // Cal: the rules hold from a real page too
  const cal = await C.evaluate(async ([annUid, benUid]) => {
    const [A, F] = await Promise.all([import('https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js'), import('https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js')]);
    const db = F.getFirestore(A.getApp('game-profile')), me = Profile.cloud.user.uid;
    const tryIt = p => p.then(() => 'allowed', e => e.code);
    return {
      readSum: await tryIt(F.getDoc(F.doc(db, 'summaries', annUid))),
      forge: await tryIt(F.setDoc(F.doc(db, 'friendships', [annUid, me].sort().join('_')), { members: [annUid, me].sort(), by: me, status: 'accepted', at: F.serverTimestamp() })),
      forgeAB: await tryIt(F.setDoc(F.doc(db, 'friendships', [annUid, benUid].sort().join('_') + 'x'), { members: [annUid, benUid].sort(), by: annUid, status: 'pending', at: F.serverTimestamp() })),
      listCodes: await tryIt(F.getDocs(F.collection(db, 'codes'))),
      listAll: await tryIt(F.getDocs(F.collection(db, 'friendships'))),
    };
  }, [await A.evaluate(() => Profile.cloud.user.uid), await B.evaluate(() => Profile.cloud.user.uid)]);
  ok(cal.readSum === 'permission-denied', "Cal (not a friend) can't read Ann's summary: " + cal.readSum);
  ok(cal.forge === 'permission-denied' && cal.forgeAB === 'permission-denied', `Cal can't forge an accepted friendship or one between others: ${cal.forge} ${cal.forgeAB}`);
  ok(cal.listCodes === 'permission-denied' && cal.listAll === 'permission-denied', `Cal can't list codes or friendships: ${cal.listCodes} ${cal.listAll}`);

  // Ann declines Cal: gone for both; Cal can't ask again
  await A.click('#fr-req button[data-f="decline"]'); await A.waitForFunction(() => document.getElementById('fr-req-p').hidden).catch(async e => { console.log('     decline state:', await A.textContent('#fr-msg'), '|', await A.evaluate(() => [...document.querySelectorAll('#fr-req button')].map(b => b.dataset.f + (b.disabled ? ':off' : ':on')).join()), '|', await A.evaluate(async () => { const [X, F] = await Promise.all([import('https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js'), import('https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js')]); const db = F.getFirestore(X.getApp('game-profile')); const s = await F.getDocs(F.query(F.collection(db, 'friendships'), F.where('members', 'array-contains', Profile.cloud.user.uid))); return JSON.stringify(s.docs.map(d => d.data().status)); })); throw e; });
  await reopenUntil(C, () => document.getElementById('fr-req-p').hidden);
  ok(await C.isHidden('#fr-req-p') && /No friends yet/.test(await C.textContent('#fr-list')), 'after the decline Cal sees no request and no friend');
  await C.fill('#fr-in', ca); await C.click('#fr-go'); await C.waitForFunction(() => /already sent/.test(document.getElementById('fr-msg').textContent));
  ok(true, 'Cal asking again: "Request already sent." (the decline sticks)');
  await C.fill('#fr-in', cc); await C.click('#fr-go'); await C.waitForFunction(() => /your own code/.test(document.getElementById('fr-msg').textContent));
  await C.fill('#fr-in', 'ZZZZZZ'); await C.click('#fr-go'); await C.waitForFunction(() => /No player/.test(document.getElementById('fr-msg').textContent));
  ok(true, 'own code and unknown code get a plain message');

  // Me: signed in line, ratings next to the stats
  await A.evaluate(() => { location.hash = 'me'; }); await A.waitForTimeout(400);
  ok((await texts(A, '#me-account')).join() === 'Ann Backed up Sign out', 'Me: name, "Backed up", Sign out: ' + (await texts(A, '#me-account')).join());
  ok(/Rating 1216/.test((await texts(A, '#st-list .st-row')).find(t => /Cribbage/.test(t)) || ''), 'Me: the cribbage row shows its rating');
  if (shots) await A.screenshot({ path: `${shots}/me-393.png` });
  await B.evaluate(() => { location.hash = 'me'; }); await B.waitForTimeout(400);
  ok(/1213\?/.test(await B.textContent('#st-list')), 'Me (laptop): Rating column with the provisional mark');
  if (shots) await B.screenshot({ path: `${shots}/me-1440.png` });

  // nothing sideways at 320 / 393 / 1440, on Friends and Me
  for (const w of [320, 393, 1440]) for (const tab of ['friends', 'me']) {
    await A.setViewportSize({ width: w, height: w > 1000 ? 900 : 659 }); await A.evaluate(t => { location.hash = t; }, tab); await A.waitForTimeout(250);
    const wide = await A.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#v-fr *, #v-me *')].filter(x => x.offsetParent && !x.closest('svg') && x.clientWidth).every(x => x.scrollWidth <= x.clientWidth + 1 || /auto|scroll|hidden/.test(getComputedStyle(x).overflowX)));
    ok(wide, `nothing sideways at ${w} (${tab})`);
  }

  // Ben removes Ann: she disappears from his list and he can no longer read her summary
  await B.evaluate(() => { location.hash = 'friends'; }); await B.waitForTimeout(200);
  B.once('dialog', d => d.accept());
  await B.click('#fr-list summary'); await B.click('#fr-list button[data-f="remove"]');
  await B.waitForFunction(() => /No friends yet/.test(document.getElementById('fr-list').textContent)).catch(async e => { console.log('     remove state:', await B.textContent('#fr-msg'), '|', await B.textContent('#fr-list')); throw e; });
  ok(true, 'Ben removes Ann (after a confirm)');

  // sign out: Friends goes back to the sign-in line
  await A.evaluate(() => { location.hash = 'me'; }); await A.click('#me-account button[data-a="out"]'); await A.evaluate(() => { location.hash = 'friends'; });
  await A.waitForFunction(() => document.getElementById('fr-body').hidden);
  ok(await A.isVisible('#fr-account button[data-a="in"]'), 'signed out again: only the sign-in line');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
} catch (e) { ok(false, 'crashed: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' ')); }
await browser.close(); for (const x of browsers) await x.close(); server.close();
console.log(bad ? bad + ' FAILED' : 'all ok');
process.exit(bad ? 1 : 0);
