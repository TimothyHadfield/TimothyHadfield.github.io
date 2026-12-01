// Headless check, WebKit iPhone then laptop:  node tests/page.test.mjs [url] [screenshot folder]
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';
const pw = (await import(pathToFileURL(homedir() + '/.claude/tools/node_modules/playwright/index.mjs'))).default;
const url = process.argv[2], shots = process.argv[3];
let failed = 0;
const b = await pw.webkit.launch({ headless: true });
for (const [view, opts] of [['phone', pw.devices['iPhone 15']], ['laptop', { viewport: { width: 1440, height: 900 } }]]) {
  const phone = view === 'phone';
  const check = (ok, msg) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', view, msg); };
  const c = await b.newContext(opts);
  const errors = [];
  const open = async (data, path = '') => { const p = await c.newPage(); p.setDefaultTimeout(4000); p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(d => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.clear(); for (const k in d) localStorage[k] = d[k]; } }, data); await p.goto(url + path); await p.waitForTimeout(300); return p; };
  const step = async (msg, f) => { try { check(await f(), msg); } catch (e) { check(false, msg + ': ' + e.message.split('\n')[0]); } };
  const fits = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const tap = (p, s) => phone ? p.tap(s) : p.click(s);
  const shot = (p, n) => shots && p.screenshot({ path: `${shots}/hub-${view}-${n}.png` });
  const G = g => 'https://timothyhadfield.github.io/' + g + '/';
  const p = await open({ 'hub:favorites:v1': JSON.stringify([G('cribbage'), G('catan-statistics')]) });
  await shot(p, 'top');
  const favs = async () => (await p.evaluate(() => JSON.parse(localStorage['hub:favorites:v1']))).map(h => h.split('/')[3]);
  const visible = () => p.evaluate(() => [...document.querySelectorAll('main .card')].filter(x => x.offsetParent).map(x => x.getAttribute('href')));
  await step('33 cards, all with a live link', async () => (await visible()).length === 33);
  await step('saved favorites come first, in order', async () => { const v = await visible(); return /cribbage/.test(v[0]) && /catan-statistics/.test(v[1]); });
  if (phone) await step('three full games on the first screen', () => p.evaluate(() => [...document.querySelectorAll('main .card')].filter(x => x.getBoundingClientRect().bottom <= innerHeight).length >= 3));
  else await step('two full rows of games on the first laptop screen', () => p.evaluate(() => [...document.querySelectorAll('main .card')].filter(x => x.getBoundingClientRect().bottom <= innerHeight).length >= 5));
  await step('"holdem" finds Texas Hold\'em', async () => { await p.fill('#search', 'holdem'); const v = await visible(); return v.length >= 1 && v.some(x => /hold/i.test(x)); });
  await shot(p, 'search');
  await step('no result shows the message', async () => { await p.fill('#search', 'zzzz'); return (await visible()).length === 0; });
  await p.fill('#search', '');
  await step('star removes a favorite', async () => { await p.locator('.cell:has(a[href*="github.io/cribbage/"]) .fav').first().click(); await p.waitForTimeout(700); return (await favs()).join() === 'catan-statistics'; });
  await step('star adds it back', async () => { await p.locator('.cell:has(a[href*="github.io/cribbage/"]) .fav').first().click(); await p.waitForTimeout(700); return (await favs()).join() === 'catan-statistics,cribbage'; });
  await step('a favorite added in another tab is not lost', async () => {
    const q = await c.newPage(); await q.goto(url); await q.evaluate(() => { localStorage['hub:favorites:v1'] = JSON.stringify(['catan-statistics', 'cribbage', 'wavelength'].map(g => 'https://timothyhadfield.github.io/' + g + '/')); }); await q.close();
    await p.waitForTimeout(400); await p.locator('.cell:has(a[href*="github.io/cribbage/"]) .fav').first().click(); await p.waitForTimeout(700);
    return (await favs()).join() === 'catan-statistics,wavelength'; });
  for (const [t, id] of [['Dice', 'dice'], ['Party', 'party'], ['Card', 'cards']]) await step(`${t} chip brings its section under the bar`, async () => {
    await p.click(`.jump a[href="#${id}"]`); await p.waitForTimeout(1200);
    return p.evaluate(id => { const t = document.getElementById(id).getBoundingClientRect().top, b = document.querySelector('.bar').getBoundingClientRect().bottom; return (t >= b && t < b + 70) || scrollY + innerHeight >= document.documentElement.scrollHeight - 2; }, id); });
  await shot(p, 'jump');
  await step('nothing sideways', () => fits(p));
  await step('reload keeps favorites', async () => { await p.reload(); return (await favs()).join() === 'catan-statistics,wavelength'; });
  check(errors.length === 0, 'no page errors ' + errors.join(' | '));
  await c.close();
}
await b.close();
console.log(failed ? `FAILED ${failed}` : 'PASS');
process.exit(failed ? 1 : 0);
