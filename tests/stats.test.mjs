// My stats on the hub, headless (WebKit phone, then laptop):  node tests/stats.test.mjs [url] [screenshot folder]
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
const pw = (await import(pathToFileURL(homedir() + '/.claude/tools/node_modules/playwright/index.mjs'))).default;
const url = process.argv[2], shots = process.argv[3];
let failed = 0;
const b = await pw.webkit.launch({ headless: true });
// n games of one kind, won every `w`th, the last `c` of them challenge games; written the way the kit writes them
const log = (id, n, w, c) => ({ v: 1, g: Array.from({ length: n }, (_, i) => ({ i: id + i, e: 1797000000 + i * 60, s: 1796999000 + i * 60, u: 300, r: i % w ? 'l' : 'w', m: 'computer', ...(i >= n - c ? { c: 1 } : {}) })) });
const seed = { 'gamelog:cribbage': log('a', 30, 2, 10), 'gamelog:catan': log('b', 12, 3, 0), 'gamelog:hearts': log('c', 5, 1, 5), 'gamelog:not-a-hub-game': log('d', 3, 1, 0) };
for (const [view, opts] of [['phone', { ...pw.devices['iPhone 15'], viewport: { width: 393, height: 659 } }], ['laptop', { viewport: { width: 1280, height: 800 } }]]) {
  const check = (ok, msg) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', view, msg); };
  const c = await b.newContext({ ...opts, acceptDownloads: true }), errors = [];
  const p = await c.newPage(); p.setDefaultTimeout(4000); p.on('pageerror', e => errors.push(e.message));
  await p.goto(url); await p.waitForTimeout(300);
  check(await p.isHidden('#st-open'), 'no games played: no My stats chip');
  await p.evaluate(d => { for (const k in d) localStorage[k] = JSON.stringify(d[k]); }, seed); await p.reload(); await p.waitForTimeout(300);
  const box = await p.locator('#st-open').boundingBox();
  check(box && box.x >= 0 && box.x + box.width <= opts.viewport.width && box.y + box.height <= opts.viewport.height, 'the chip is on screen without scrolling');
  await p.click('#st-open'); await p.waitForTimeout(200);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#st-sum, #st-list .st-row')].map(r => [...r.children].map(x => x.textContent.trim()).join('|') + '|' + (r.getAttribute('href') || '')));
  check(rows.join('\n') === ['All games|47|51%|67% of 15|', 'Cribbage|30|50%|50% of 10|/cribbage/?stats', 'Catan|12|33%|–|/catan-statistics/?stats', 'Hearts|5|100%|100% of 5|/hearts-spades/?stats#hearts'].join('\n'), 'one row per game, newest first, with the right numbers and links\n' + rows.join('\n'));
  check(await p.evaluate(() => { const d = document.getElementById('stats').getBoundingClientRect(); return d.left >= 0 && d.right <= innerWidth && d.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#stats .st-row > *')].every(x => x.scrollWidth <= x.clientWidth + 1); }), 'the panel fits and nothing is cut');
  if (shots) await p.screenshot({ path: `${shots}/hub-stats-${view}.png` });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#st-export')]); const file = await dl.path(), text = readFileSync(file, 'utf8');
  await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.evaluate(() => { localStorage['gamelog:cribbage'] = JSON.stringify({ v: 1, g: [{ i: 'x1', e: 1797100000, r: 'w', m: 'computer', u: 60 }] }); }); await p.reload(); await p.waitForTimeout(200); await p.click('#st-open');
  await p.setInputFiles('#st-file', { name: 'all.json', mimeType: 'application/json', buffer: Buffer.from(text) }); await p.waitForTimeout(400);
  check(/^Cribbage\|31\|/.test((await p.evaluate(() => [...document.querySelectorAll('#st-list .st-row')].map(r => [...r.children].map(x => x.textContent).join('|')))).find(x => /Cribbage/.test(x)) || ''), 'an exported file adds its games to the ones already here: ' + await p.textContent('#st-msg'));
  await p.click('#st-close'); check(await p.isHidden('#stats'), 'it closes');
  check(!errors.length, 'no page errors ' + errors.join(' | '));
  await c.close();
}
// storage blocked: the page still works, without the chip
{ const c = await b.newContext(), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); }); await p.goto(url); await p.waitForTimeout(300);
  const ok = !errors.length && await p.isHidden('#st-open') && (await p.locator('main .card').count()) === 41; if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', 'storage blocked: the page still works', errors.join(' | ')); }
await b.close(); console.log(failed ? failed + ' FAILED' : 'all ok'); process.exitCode = failed ? 1 : 0;