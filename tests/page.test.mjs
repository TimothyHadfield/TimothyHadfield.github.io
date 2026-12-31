// Headless check, WebKit iPhone then laptop:  node tests/page.test.mjs [url] [screenshot folder]
// The number of games comes from the page itself (every <a class="card"> in the served HTML), so adding a card needs no test change.
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';
const pw = (await import(pathToFileURL(homedir() + '/.claude/tools/node_modules/playwright/index.mjs'))).default;
const url = process.argv[2], shots = process.argv[3];
const html = await (await fetch(url, { cache: 'no-store' })).text();
const N = (html.match(/<a class="card"/g) || []).length;
const SECTION = {}; // cards per section, from the HTML
html.split(/<h2 class="section-title" id="/).slice(1).forEach(s => { const id = s.split('"')[0]; SECTION[id] = (s.match(/<a class="card"/g) || []).length; });
console.log('games on the page:', N, JSON.stringify(SECTION));
let failed = 0;
if (N < 40) { console.log('FAIL fewer than 40 cards found in the HTML'); failed++; }
const now = Math.floor(Date.now() / 1000);
// a game log written the way the stats kit writes it: n games, the last one `ago` seconds back
const log = (id, n, ago) => JSON.stringify({ v: 1, g: Array.from({ length: n }, (_, i) => ({ i: id + i, e: now - ago - (n - 1 - i) * 3600, u: 300, r: i % 2 ? 'l' : 'w', m: 'computer' })) });
const b = await pw.webkit.launch({ headless: true });
for (const [view, opts] of [['phone', { ...pw.devices['iPhone 15'], viewport: { width: 393, height: 659 } }], ['laptop', { viewport: { width: 1440, height: 900 } }]]) {
  const phone = view === 'phone';
  const check = (ok, msg) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', view, msg); };
  const c = await b.newContext(opts);
  const errors = [];
  const open = async (data, path = '') => { const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.addInitScript(d => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.clear(); for (const k in d) localStorage[k] = d[k]; } }, data); await p.goto(url + path); await p.waitForTimeout(400); return p; };
  const step = async (msg, f) => { try { check(await f(), msg); } catch (e) { check(false, msg + ': ' + e.message.split('\n')[0]); } };
  const fits = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const tap = (p, s) => phone ? p.tap(s) : p.click(s);
  const shot = (p, n) => shots && p.screenshot({ path: `${shots}/hub-${view}-${n}.png` });
  const G = g => 'https://timothyhadfield.github.io/' + g + '/';
  // seeded: Coup played an hour ago (kit name = site name), Catan two days ago (kit name "catan" -> catan-statistics), two starred games
  const seed = { 'hub:favorites:v1': JSON.stringify([G('cribbage'), G('risk')]), 'gamelog:coup': log('a', 3, 3600), 'gamelog:catan': log('b', 4, 2 * 86400) };
  const p = await open(seed);
  await shot(p, 'top');
  const favs = async () => (await p.evaluate(() => JSON.parse(localStorage['hub:favorites:v1']))).map(h => h.split('/')[3]);
  const visible = () => p.evaluate(() => [...document.querySelectorAll('main .grid .card')].filter(x => x.offsetParent).map(x => x.getAttribute('href')));
  const tiles = () => p.evaluate(() => [...document.querySelectorAll('#cont-grid .tile')].filter(x => x.offsetParent).map(x => x.getAttribute('href').split('/')[3] + ':' + x.querySelector('small').textContent));

  await step(`all ${N} cards show, each with a live link`, async () => { const v = await visible(); return v.length === N && v.every(h => /^https:\/\/timothyhadfield\.github\.io\/[a-z0-9-]+\/$/.test(h)) && new Set(v).size === N; });
  await step('Continue: last played first (newest first), then starred in the order starred', async () => { const t = await tiles(); console.log('     ', t.join(' | ')); return t.join() === 'coup:Played today,catan-statistics:Played 2 days ago,cribbage:Starred,risk:Starred'; });
  await step('the first Continue tile is on screen without scrolling', () => p.evaluate(() => { const r = document.querySelector('#cont-grid .tile').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight - 80; }));
  await step('a starred game keeps its place in its section too (filled star)', () => p.evaluate(() => document.querySelector('main .grid .cell:has(a[href$="/risk/"]) .fav').getAttribute('aria-pressed') === 'true'));
  await step('every card has its own cover (img/covers/<repo>.svg): it exists, loads, is under 6 KB and sized so nothing jumps', async () => {
    const bad = await p.evaluate(async () => (await Promise.all([...document.querySelectorAll('main .grid .card')].map(async card => {
      const slug = card.getAttribute('href').split('/')[3], i = card.querySelector('img.pic');
      if (!i || i.getAttribute('src') !== 'img/covers/' + slug + '.svg' || !i.getAttribute('width') || !i.getAttribute('height')) return slug + ' (no cover on the card)';
      const r = await fetch(i.src), size = r.ok ? (await r.blob()).size : 0;
      await i.decode().catch(() => null);
      return r.ok && size <= 6144 && i.naturalWidth > 0 ? '' : slug + ' (' + r.status + ', ' + size + ' bytes)';
    }))).filter(Boolean));
    if (bad.length) console.log('     ', bad.join(' | '));
    return !bad.length; });
  if (phone) await step('at least 6 games on screen before scrolling (their pictures clear of the tab bar)', async () => {
    const q = await c.newPage(); await q.goto(url); await q.evaluate(() => localStorage.clear()); await q.reload(); await q.waitForTimeout(300);
    const n = await q.evaluate(() => { const bar = document.querySelector('.tabs').getBoundingClientRect().top; return [...document.querySelectorAll('main .grid .card .pic')].filter(x => x.getBoundingClientRect().bottom <= bar).length; });
    await q.close(); await p.evaluate(d => { for (const k in d) localStorage[k] = d[k]; }, seed); console.log('      games:', n); return n >= 6; });
  await step(phone ? '2 cards across on a phone' : '6 cards across on a laptop', () => p.evaluate(ph => { const xs = new Set([...document.querySelectorAll('#cards + .grid .card')].map(x => Math.round(x.getBoundingClientRect().left))); return ph ? xs.size === 2 : xs.size === 6; }, phone));

  // 2026-12-31, Tim: "if you click a game, it brings you straight to the game, you don't have to click 'open' for a second time"
  const MORE = g => `main .grid .cell:has(a[href$="/${g}/"]) .more`;
  const fresh = async () => { const q = await c.newPage(); q.setDefaultTimeout(20000); await c.route('**/timothyhadfield.github.io/*/', r => r.fulfill({ contentType: 'text/html', body: 'game' })); await q.goto(url); await q.waitForTimeout(300); return q; };
  const at = (q, g) => q.evaluate(g => document.querySelector(`main .grid .card[href$="/${g}/"]`).getBoundingClientRect().top, g);
  await step('one tap on a card opens the game, and Back returns to the same spot', async () => {
    const q = await fresh(); await q.evaluate(() => document.querySelector('main .grid .card[href$="/clue/"]').scrollIntoView({ block: 'center' })); await q.waitForTimeout(200);
    const y = await at(q, 'clue'); await tap(q, 'main .grid .card[href$="/clue/"]'); await q.waitForURL('**/clue/', { timeout: 3000 });
    await q.goBack(); await q.waitForTimeout(600); const y2 = await at(q, 'clue'); console.log('      card at', y, 'then', y2);
    const ok = q.url() === url && Math.abs(y - y2) < 3 && !(await q.evaluate(() => document.getElementById('info').open)); await q.close(); return ok; });
  await step('same spot too when Continue gets a new row while you play', async () => {
    const q = await fresh(); await q.evaluate(() => { localStorage.clear(); }); await q.reload(); await q.waitForTimeout(300);
    await q.evaluate(() => document.querySelector('main .grid .card[href$="/clue/"]').scrollIntoView({ block: 'center' })); await q.waitForTimeout(200);
    const y = await at(q, 'clue'); await tap(q, 'main .grid .card[href$="/clue/"]'); await q.waitForURL('**/clue/', { timeout: 3000 });
    const o = await c.newPage(); await o.goto(url); await o.evaluate(d => { for (const k in d) localStorage[k] = d[k]; }, seed); await o.close();
    await q.goBack(); await q.waitForTimeout(600); const y2 = await at(q, 'clue'); console.log('      card at', y, 'then', y2);
    const ok = Math.abs(y - y2) < 3 && await q.isVisible('#cont-grid .tile'); await q.close(); return ok; });
  await step('a searched game opens in one tap, and Back keeps the search', async () => {
    const q = await fresh(); await q.fill('#search', 'poker'); await tap(q, 'main .grid .card[href$="/texas-holdem/"]'); await q.waitForURL('**/texas-holdem/', { timeout: 3000 });
    await q.goBack(); await q.waitForTimeout(600); const ok = await q.inputValue('#search') === 'poker' && await q.locator('main .grid .card:visible').count() < 5; await q.close(); return ok; });
  await step('a Continue tile opens its game in one tap', async () => {
    const q = await fresh(); await tap(q, '#cont-grid .tile[href$="/cribbage/"]'); await q.waitForURL('**/cribbage/', { timeout: 3000 }); await q.close(); return true; });
  if (!phone) await step('Ctrl+click opens a new tab and leaves the Hub alone', async () => {
    const q = await fresh(); const [n] = await Promise.all([c.waitForEvent('page', { timeout: 5000 }), q.click('main .grid .card[href$="/risk/"]', { modifiers: ['ControlOrMeta'] })]);
    const ok = q.url() === url && !(await q.evaluate(() => document.getElementById('info').open)); await n.close(); await q.close(); return ok; });
  await step('the i and the star are 44 px, apart, on every card and tile, and never over the name', () => p.evaluate(() => [...document.querySelectorAll('.cell')].every(x => {
    const [m, f] = ['.more', '.fav'].map(s => x.querySelector(s).getBoundingClientRect()), pic = x.querySelector('.pic').getBoundingClientRect();
    return m.width >= 44 && m.height >= 44 && f.left - m.right >= 40 && m.bottom <= pic.bottom; })));
  await step('the i on a Continue tile opens its details', async () => { const q = await fresh(); await tap(q, '#cont-grid .cell:has(a[href$="/risk/"]) .more'); await q.waitForTimeout(300); const ok = q.url() === url && /Risk/.test(await q.textContent('#in-name')) && await q.evaluate(() => document.getElementById('info').open); await q.close(); return ok; });

  await step('tap the i on a card: its details open (description, icons with words, tags, Open link)', async () => {
    await p.evaluate(() => scrollTo(0, 0));
    await tap(p, MORE('dominion')); await p.waitForTimeout(300);
    const d = await p.evaluate(() => ({ open: document.getElementById('info').open, name: document.getElementById('in-name').textContent, text: document.getElementById('in-text').textContent, feats: document.getElementById('in-feats').textContent, tags: document.getElementById('in-tags').textContent, go: document.getElementById('in-go').getAttribute('href'), url: location.href }));
    return d.open && /Dominion/.test(d.name) && /Dominion base game/.test(d.text) && /vs computer/.test(d.feats) && /Online/.test(d.feats) && /Card game/.test(d.tags) && d.go === 'https://timothyhadfield.github.io/dominion/' && !/dominion/.test(d.url);
  });
  await shot(p, 'details');
  await step("the details show the game's screenshot", () => p.evaluate(async () => { const i = document.querySelector('#in-pic img'); await i.decode().catch(() => null); return i.getAttribute('src') === 'img/games/dominion.jpg' && i.naturalWidth > 0; }));
  await step('the details fit on screen', () => p.evaluate(() => { const r = document.getElementById('info').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1 && r.top >= 0; }));
  await step('star in the details adds it to Continue', async () => { await tap(p, '#in-fav'); await p.waitForTimeout(200); return (await favs()).join() === 'cribbage,risk,dominion' && (await tiles()).some(t => t.startsWith('dominion:')); });
  await step('star in the details again removes it', async () => { await tap(p, '#in-fav'); await p.waitForTimeout(200); return (await favs()).join() === 'cribbage,risk'; });
  await step('close button closes the details', async () => { await tap(p, '#in-x'); await p.waitForTimeout(200); return !(await p.evaluate(() => document.getElementById('info').open)); });

  // Back button (2026-12-30): the details have their own history entry
  const isOpen = q => q.evaluate(() => document.getElementById('info').open);
  await step('Back closes the details and stays here, at the same spot', async () => {
    const q = await c.newPage(); q.setDefaultTimeout(20000); await q.goto(url); await q.waitForTimeout(300);
    await tap(q, MORE('risk')); await q.waitForTimeout(300); const was = await isOpen(q), y = await q.evaluate(() => scrollY); // the tap itself scrolls to the card
    await q.goBack().catch(() => null); await q.waitForTimeout(400);
    const ok = was && q.url() === url && !(await isOpen(q)) && await q.evaluate(y => Math.abs(scrollY - y) < 3, y);
    await q.close(); return ok; });
  await step('closed with the button: the next Back leaves (no dead press)', async () => {
    const q = await c.newPage(); q.setDefaultTimeout(20000); await q.goto(url + 'icon.svg'); await q.goto(url); await q.waitForTimeout(300);
    for (const how of ['#in-x', 'Escape']) { await tap(q, MORE('dominion')); await q.waitForTimeout(300); if (how === 'Escape') await q.keyboard.press(how); else await tap(q, how); await q.waitForTimeout(300); if (await isOpen(q)) return false; }
    await q.goBack().catch(() => null); await q.waitForTimeout(400);
    const ok = q.url() === url + 'icon.svg'; await q.close(); return ok; });
  await step('Open, then Back from the game: the details are there again, and Back closes them', async () => {
    const q = await c.newPage(); q.setDefaultTimeout(20000); await q.route('**/risk/', r => r.fulfill({ contentType: 'text/html', body: 'game' }));
    await q.goto(url); await q.waitForTimeout(300); await tap(q, MORE('risk')); await q.waitForTimeout(300); await tap(q, '#in-go'); await q.waitForURL('**/risk/');
    await q.goBack().catch(() => null); await q.waitForTimeout(600); const again = q.url() === url && await isOpen(q) && /Risk/.test(await q.textContent('#in-name'));
    await q.goBack().catch(() => null); await q.waitForTimeout(400); const ok = again && q.url() === url && !(await isOpen(q)); await q.close(); return ok; });

  for (const [w, g] of Object.entries({ poker: 'texas-holdem', yahtzee: 'yacht-dice', othello: 'reversi', cluedo: 'clue', 'lost cities': 'venture-lab', venture: 'venture-lab', draughts: 'checkers' }))
    await step(`"${w}" finds ${g}`, async () => { await p.fill('#search', w); return (await visible()).some(x => x.endsWith('/' + g + '/')); });
  await step('ways to play match the games', async () => {
    const got = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('main .grid .card')].map(x => [x.getAttribute('href').split('/')[3], x.dataset.f])));
    const want = { 'bottle-pour': 'cpu net phone', 'poison-pick': 'cpu net phone', bank: 'cpu net phone', 'dont-say-it': 'net phone', 'one-word-hints': 'net phone', 'word-ladder': 'net phone' };
    return Object.entries(want).every(([g, f]) => got[g] === f); });
  await step('a search looks in every category, even with one switched on', async () => {
    await p.fill('#search', ''); await p.click('.jump button[data-cat="mini"]'); await p.fill('#search', 'monopoly');
    const v = await visible(), lit = await p.locator('.jump button[aria-pressed="true"]').count(); await shot(p, 'chip-search');
    return v.some(x => /monopoly/.test(x)) && !lit; });

  await step('"holdem" finds Texas Hold\'em and hides Continue', async () => { await p.fill('#search', 'holdem'); const v = await visible(); return v.length >= 1 && v.some(x => /hold/i.test(x)) && await p.isHidden('#continue'); });
  await step('"one phone" finds the one-phone games', async () => { await p.fill('#search', 'one phone'); const v = await visible(); return v.some(x => /reversi/.test(x)) && !v.some(x => /dominion/.test(x)); });
  await step('no result shows the message', async () => { await p.fill('#search', 'zzzz'); return (await visible()).length === 0 && await p.isVisible('#no-match'); });
  await p.fill('#search', '');
  await step('empty search: every card and Continue are back', async () => (await visible()).length === N && await p.isVisible('#continue'));

  await step('star on a card removes a favorite', async () => { await p.locator('main .grid .cell:has(a[href$="/cribbage/"]) .fav').click(); await p.waitForTimeout(300); return (await favs()).join() === 'risk' && !(await tiles()).some(t => t.startsWith('cribbage:')); });
  await step('star adds it back (at the end)', async () => { await p.locator('main .grid .cell:has(a[href$="/cribbage/"]) .fav').click(); await p.waitForTimeout(300); return (await favs()).join() === 'risk,cribbage'; });
  await step('star on a Continue tile removes it', async () => { await p.locator('#cont-grid .cell:has(a[href$="/risk/"]) .fav').click(); await p.waitForTimeout(300); return (await favs()).join() === 'cribbage' && !(await tiles()).some(t => t.startsWith('risk:')); });
  await step('a favorite added in another tab is not lost', async () => {
    const q = await c.newPage(); await q.goto(url); await q.evaluate(() => { localStorage['hub:favorites:v1'] = JSON.stringify(['cribbage', 'wavelength'].map(g => 'https://timothyhadfield.github.io/' + g + '/')); }); await q.close();
    await p.waitForTimeout(400); await p.locator('main .grid .cell:has(a[href$="/cribbage/"]) .fav').click(); await p.waitForTimeout(300);
    return (await favs()).join() === 'wavelength'; });

  for (const [t, id] of [['Dice', 'dice'], ['Party', 'party'], ['Card', 'cards']]) await step(`${t} chip shows only its ${SECTION[id]} games`, async () => {
    await p.click(`.jump button[data-cat="${id}"]`); await p.waitForTimeout(200);
    return p.evaluate(([id, n]) => { const v = [...document.querySelectorAll('main .grid .card')].filter(x => x.offsetParent); return v.length === n && v.every(x => x.closest('.grid').previousElementSibling.id === id) && document.getElementById('continue').hidden; }, [id, SECTION[id]]); });
  await shot(p, 'chip');
  await step('tap the chip again: every game', async () => { await p.click('.jump button[data-cat="cards"]'); await p.waitForTimeout(200); return (await visible()).length === N; });
  await step('search + chips stay on screen while scrolling', async () => { await p.evaluate(() => scrollTo(0, 2500)); await p.waitForTimeout(200); return p.evaluate(() => { const s = document.getElementById('search').getBoundingClientRect(), j = document.querySelector('.jump').getBoundingClientRect(); return s.top >= 0 && j.bottom <= innerHeight / 3; }); });
  await step('the tabs stay on screen while scrolling', () => p.evaluate(() => { const r = document.getElementById('tab-me').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));

  await step('Me tab: My stats show, the games list hides, Back returns to Games', async () => {
    await tap(p, '#tab-me'); await p.waitForTimeout(300);
    const me = await p.evaluate(() => location.hash === '#me' && !document.getElementById('v-me').hidden && document.getElementById('v-games').hidden && document.getElementById('tab-me').getAttribute('aria-current') === 'page' && scrollY === 0);
    await shot(p, 'me');
    await p.goBack(); await p.waitForTimeout(300);
    const back = await p.evaluate(() => !document.getElementById('v-games').hidden && document.getElementById('v-me').hidden);
    return me && back; });

  await step('Friends tab (signed out): only the sign-in line, search hidden, tab on screen', async () => {
    const r = await p.evaluate(() => document.getElementById('tab-friends').getBoundingClientRect());
    await tap(p, '#tab-friends'); await p.waitForTimeout(300);
    const ok = await p.evaluate(() => location.hash === '#friends' && !document.getElementById('v-fr').hidden && document.getElementById('v-games').hidden && document.getElementById('v-me').hidden
      && document.getElementById('fr-body').hidden && /Sign in with Google/.test(document.getElementById('fr-account').textContent) && !document.getElementById('search').offsetParent);
    await shot(p, 'friends');
    await p.goBack(); await p.waitForTimeout(300);
    return ok && r.top >= 0 && r.bottom <= p.viewportSize().height && r.right <= p.viewportSize().width; });

  const size = p.viewportSize();
  for (const w of [320, 393, 1440]) {
    await p.setViewportSize({ width: w, height: w > 1000 ? 900 : 659 }); await p.waitForTimeout(250);
    for (const tab of ['games', 'me', 'friends']) {
      await p.evaluate(t => { location.hash = t; }, tab); await p.waitForTimeout(200);
      await step(`nothing sideways and nothing clipped at ${w} (${tab})`, async () => {
        const bad = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(x => {
          const s = getComputedStyle(x), scrolls = /auto|scroll/;
          if (!x.clientWidth || s.display === 'inline' || x.closest('svg') || x.closest('dialog:not([open])') || !x.offsetParent && s.position !== 'fixed') return false;
          // the card hides the picture's rounded corners only; the picture itself is cropped to 16:9 on purpose
          return (x.scrollWidth > x.clientWidth + 1 && !scrolls.test(s.overflowX)) || (x.scrollHeight > x.clientHeight + 1 && !scrolls.test(s.overflowY) && !x.matches('.icon'));
        }).map(x => x.tagName + '.' + x.className + ' ' + x.scrollWidth + '/' + x.clientWidth + ' ' + x.scrollHeight + '/' + x.clientHeight));
        if (bad.length) console.log(bad.length, bad.slice(0, 4).join(' | '));
        return !bad.length && await fits(p); });
      if (tab === 'games') await step(`the words under each name fit on one line at ${w}`, () => p.evaluate(() => [...document.querySelectorAll('main .card .feats')].length > 40 && [...document.querySelectorAll('main .card .feats')].every(f => f.scrollWidth <= f.clientWidth && f.getBoundingClientRect().height < 34)));
      if (tab === 'games') await step(`every game name shows in full at ${w}`, () => p.evaluate(() => [...document.querySelectorAll('main .card h2')].every(h => h.scrollWidth <= h.clientWidth + 1 && h.getBoundingClientRect().height > 10)));
    }
    if (shots && phone) await p.screenshot({ path: `${shots}/hub-w${w}.png` });
  }
  await p.setViewportSize(size);
  await p.evaluate(() => { location.hash = 'games'; });
  await step('reload keeps favorites', async () => { await p.reload(); await p.waitForTimeout(300); return (await favs()).join() === 'wavelength' && (await tiles()).some(t => t.startsWith('wavelength:')); });
  await step('nobody played or starred anything: no Continue row, taking no space', async () => {
    const q = await c.newPage(); await q.goto(url); await q.evaluate(() => localStorage.clear()); await q.reload(); await q.waitForTimeout(300);
    const ok = await q.evaluate(() => document.getElementById('continue').hidden && document.querySelector('#cards').getBoundingClientRect().top < document.querySelector('.top').getBoundingClientRect().bottom + 30);
    await q.close(); return ok; });
  check(errors.length === 0, 'no page errors ' + errors.join(' | '));
  await c.close();
}
await b.close();
console.log(failed ? `FAILED ${failed}` : 'PASS');
process.exit(failed ? 1 : 0);
