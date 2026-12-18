// My stats in the hub's Me tab, headless (WebKit phone, then laptop):  node tests/stats.test.mjs [url] [screenshot folder]
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
const pw = (await import(pathToFileURL(homedir() + '/.claude/tools/node_modules/playwright/index.mjs'))).default;
const url = process.argv[2], shots = process.argv[3];
const N = ((await (await fetch(url, { cache: 'no-store' })).text()).match(/<a class="card"/g) || []).length; // games on the page
let failed = 0;
const b = await pw.webkit.launch({ headless: true });
const now = Math.floor(Date.now() / 1000);
// n games of one kind, won every `w`th, the last `c` of them challenge games, a day apart up to `ago` seconds back; written the way the kit writes them
const log = (id, n, w, c, ago) => ({ v: 1, g: Array.from({ length: n }, (_, i) => ({ i: id + i, e: now - ago - (n - 1 - i) * 86400, s: now - ago - (n - 1 - i) * 86400 - 300, u: 300, r: i % w ? 'l' : 'w', m: 'computer', ...(i >= n - c ? { c: 1 } : {}) })) });
const seed = { 'gamelog:cribbage': log('a', 30, 2, 10, 600), 'gamelog:catan': log('b', 12, 3, 0, 3000), 'gamelog:hearts': log('c', 5, 1, 5, 9000), 'gamelog:not-a-hub-game': log('d', 3, 1, 0, 60) };
for (const [view, opts] of [['phone', { ...pw.devices['iPhone 15'], viewport: { width: 393, height: 659 } }], ['laptop', { viewport: { width: 1280, height: 800 } }]]) {
  const check = (ok, msg) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', view, msg); };
  const c = await b.newContext({ ...opts, acceptDownloads: true }), errors = [];
  const p = await c.newPage(); p.setDefaultTimeout(4000); p.on('pageerror', e => errors.push(e.message));
  await p.goto(url); await p.waitForTimeout(300);
  const tab = await p.locator('#tab-me').boundingBox();
  check(tab && tab.x >= 0 && tab.x + tab.width <= opts.viewport.width && tab.y >= 0 && tab.y + tab.height <= opts.viewport.height, 'the Me tab is on screen without scrolling');
  await p.click('#tab-me'); await p.waitForTimeout(200);
  check(/No games played/.test(await p.textContent('#st-list')) && await p.isVisible('#st-import') && await p.isHidden('#me-week'), 'no games played: says so, Import still there, no chart');
  await p.waitForSelector('#me-account button[data-a="in"]:not([disabled])', { timeout: 20000 }).catch(() => {});
  check(/Sign in with Google/.test(await p.textContent('#me-account')) && await p.isEnabled('#me-account button[data-a="in"]'), 'signed out: one sign-in line on top of Me (button ready)');
  await p.evaluate(d => { for (const k in d) localStorage[k] = JSON.stringify(d[k]); }, seed); await p.reload(); await p.waitForTimeout(300);
  check(await p.isVisible('#v-me'), 'a reload on #me stays on Me');
  const rows = await p.evaluate(() => [...document.querySelectorAll('#st-sum, #st-list .st-row')].map(r => [r.children[0].firstChild.textContent.trim(), ...[...r.children].slice(1).map(x => x.textContent.trim())].join('|') + '|' + (r.getAttribute('href') || '')));
  check(rows.join('\n') === ['All games|47|51%|–|–|67% of 15|', 'Cribbage|30|50%|L1|–|50% of 10|/cribbage/?stats', 'Catan|12|33%|L2|–|–|/catan-statistics/?stats', 'Hearts|5|100%|W5|–|100% of 5|/hearts-spades/?stats#hearts'].join('\n'), 'one row per game, newest first, with the right numbers, streaks and links\n' + rows.join('\n'));
  const nums = await p.evaluate(() => [...document.querySelectorAll('#me-nums b')].map(x => x.textContent).join('|'));
  check(nums === '47|24|51%|5', 'totals: played, won, win rate, best streak: ' + nums);
  const bars = await p.evaluate(() => [...document.querySelectorAll('#me-chart g')].map(g => g.querySelector('title').textContent.match(/: (\d+)/)[1]).join(','));
  // this week: cribbage's last 7 + catan's last 7 (a day apart) + hearts' last 5 = 19 games... counted by the test, not by hand
  const exp = (() => { const n = Array(12).fill(0); for (const k in seed) if (k !== 'gamelog:not-a-hub-game') seed[k].g.forEach(q => { const w = Math.floor((now - q.e) / 604800); if (w < 12) n[11 - w]++; }); return n.join(','); })();
  check(bars === exp, 'games per week, last 12 weeks: ' + bars);
  check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#v-me .st-row > *, #me-nums > *')].every(x => x.scrollWidth <= x.clientWidth + 1)), 'nothing sideways, nothing cut');
  if (view === 'phone') check(await p.evaluate(() => getComputedStyle(document.querySelector('#st-list .st-row .ch')).display === 'none' && getComputedStyle(document.querySelector('#st-list .st-row .ch-m')).display === 'block'), 'phone: challenge goes under the name');
  if (shots) await p.screenshot({ path: `${shots}/hub-stats-${view}.png` });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#st-export')]); const file = await dl.path(), text = readFileSync(file, 'utf8');
  await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.evaluate(() => { localStorage['gamelog:cribbage'] = JSON.stringify({ v: 1, g: [{ i: 'x1', e: Math.floor(Date.now() / 1000) - 60, r: 'w', m: 'computer', u: 60 }] }); }); await p.reload(); await p.waitForTimeout(200);
  await p.setInputFiles('#st-file', { name: 'all.json', mimeType: 'application/json', buffer: Buffer.from(text) }); await p.waitForTimeout(400);
  check(/^Cribbage\|31\|/.test((await p.evaluate(() => [...document.querySelectorAll('#st-list .st-row')].map(r => [r.children[0].firstChild.textContent, ...[...r.children].slice(1).map(x => x.textContent)].join('|')))).find(x => /Cribbage/.test(x)) || ''), 'an exported file adds its games to the ones already here: ' + await p.textContent('#st-msg'));
  await p.click('#tab-games'); await p.waitForTimeout(200);
  check(await p.isHidden('#v-me') && await p.isVisible('#v-games'), 'Games tab goes back to the games');
  check(!errors.length, 'no page errors ' + errors.join(' | '));
  await c.close();
}
// storage blocked: the page still works
{ const c = await b.newContext(), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); }); await p.goto(url + '#me'); await p.waitForTimeout(300);
  const ok = !errors.length && /No games played/.test(await p.textContent('#st-list')) && (await p.locator('main .card').count()) === N; if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', 'storage blocked: the page still works', errors.join(' | ')); }
await b.close(); console.log(failed ? failed + ' FAILED' : 'all ok'); process.exitCode = failed ? 1 : 0;
