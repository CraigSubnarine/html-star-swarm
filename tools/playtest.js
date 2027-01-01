// Headless playtest: phone upright, phone sideways, desktop, side by side. Pictures go to playtest-output/.
// NODE_PATH must point at playwright-core, then: node tools/playtest.js [phone|sideways|desktop]
const { chromium } = require('playwright-core');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'playtest-output'), PORT = 8801;
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((q, r) => {
  const f = path.join(root, q.url.split('?')[0] === '/' ? 'index.html' : path.normalize(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }).end(fs.readFileSync(f));
});
let failed = 0;

async function part(browser, name, opts) {
  const check = (what, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} [${name}] ${what} ${extra}`); if (!ok) failed++; };
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(e.stack));
  await page.route('**/rest/v1/{scores,feedback,saves}**', r => r.request().method() === 'GET' ? r.continue() : r.abort()); // never post from a test
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.addScriptTag({ path: path.join(__dirname, 'bot.js') });
  await page.evaluate(() => document.fonts.ready);
  const shot = n => page.screenshot({ path: path.join(out, `${name}-${n}.png`) });
  const press = s => opts.hasTouch ? page.tap(s) : page.click(s);
  const V = opts.viewport, G = f => page.evaluate(f);
  const step = (s, play = true) => page.evaluate(([s, play]) => { const M = mothfall; for (let i = 0; i < s * 60 && M.app === 'playing'; i++) { if (play && i % 4 === 0) M.game.steer(botThink(M.game, 1, Math.random)); if (i === Math.max(0, Math.round(s * 60) - 14)) M.calm(); M.update(1 / 60); } for (let i = 0; i < 8; i++) M.draw(); }, [s, play]);
  const fits = async (what, scrollOk) => { const r = await page.evaluate(() => { const ui = document.getElementById('ui'), bad = [...document.querySelectorAll('#ui button, #ui a, #pauseBtn')].filter(b => b.offsetWidth && (b.offsetHeight < 44 || b.getBoundingClientRect().left < 0 || b.getBoundingClientRect().right > innerWidth + 1 || b.scrollWidth > b.clientWidth + 2)).map(b => b.textContent.trim() || b.id); return { bad, over: ui.hidden ? 0 : ui.scrollHeight - ui.clientHeight, wide: document.documentElement.scrollWidth > innerWidth }; }); check(`${what} fits`, !r.bad.length && !r.wide && (scrollOk || r.over <= 0), JSON.stringify(r)); };

  await page.waitForTimeout(500); await shot('01-menu'); await fits('menu', name === 'sideways');
  check('one flag', await page.locator('[data-arcade-suggest], .arcade-flag').count() === 1);
  await press('[data-action=settings]'); await press('[data-set=sound]');
  check('a setting is kept', await G(() => JSON.parse(localStorage['mothfall-settings']).sound === false)); await press('[data-set=sound]');
  await shot('02-settings'); await fits('settings', name === 'sideways');
  await press('[data-action=help]'); await shot('03-help'); await fits('help', true); await press('[data-action=helpback]'); await press('[data-action=back]');
  await press('[data-action=board]'); await page.waitForTimeout(1500); await shot('04-board'); check('board loads from the real backend', !/Loading|Couldn/.test(await page.textContent('#rows'))); await press('[data-action=main]');

  await G(() => { mothfall.manual = true; }); await press('[data-action=play]');
  await step(.6); await shot('05-start');
  check('the menu tap didn’t count as play', await G(() => mothfall.app === 'playing' && !mothfall.game.tight));
  // Steering with a real finger or mouse.
  const x0 = await G(() => mothfall.game.ship.x), y = V.height * .9;
  let cdp, touch;
  if (opts.hasTouch) {
    cdp = await ctx.newCDPSession(page); touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    await touch('touchStart', [{ x: V.width * .5, y }]); for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x: V.width * .5 + i * 12, y }]); await touch('touchEnd', []);
  } else await page.mouse.move(V.width * .5 + 120, y, { steps: 4 });
  await step(.5, false);
  check('dragging steers', await G(() => mothfall.game.ship.x) > x0 + 40); check('a drag is not a tap', await G(() => !mothfall.game.tight));
  if (opts.hasTouch) await page.touchscreen.tap(V.width * .5, y); else await page.keyboard.press('Space');
  check('a tap gathers the stars', await G(() => mothfall.game.tight)); await G(() => mothfall.game.swap());
  await G(() => { mothfall.game.safe = true; }); await step(3.5); await shot('06-entering');
  await step(3.5, false); await shot('07-formation');
  const star = await page.evaluate(() => { const M = mothfall, g = M.game; for (let i = 0; i < 3600 && !g.stars.length && g.wave < 3; i++) { const c = g.moths.find(m => m.star), f = g.falling[0]; g.steer(f ? f.x : c ? c.x : botThink(g, 1, Math.random)); M.update(1 / 60); } M.draw(); return g.stars.length; });
  check('a star can be rescued on night 1', star > 0); await shot('08-rescued');

  // Pause, leave, continue.
  await press('#pauseBtn'); check('pause button', await G(() => mothfall.app === 'paused')); await shot('09-pause'); await fits('pause', name === 'sideways');
  await press('[data-action=settings]'); check('difficulty is locked mid-run', await page.isDisabled('[data-set=level]')); await press('[data-action=back]');
  await press('[data-action=menu]'); await shot('10-menu-continue'); await press('[data-action=continue]'); check('the run comes back', await G(() => mothfall.app === 'playing' && mothfall.game.night === 1));

  // Play on to the first gift, then pick it with a real tap.
  const until = (app, s = 200) => page.evaluate(([app, s]) => { const M = mothfall; M.game.safe = true; for (let i = 0; i < s * 60 && M.app === 'playing'; i++) { if (i % 4 === 0) M.game.steer(botThink(M.game, 1, Math.random)); M.update(1 / 60); } M.draw(); return M.app === app; }, [app, s]);
  check('night 1 ends in a choice', await until('choice')); await shot('11-choice'); await fits('choice', name === 'sideways');
  const gifts = await page.locator('.gift').count(); await press('.gift >> nth=0');
  check('three gifts, one taken', gifts === 3 && await G(() => Object.values(mothfall.game.owned).length === 1 && mothfall.game.night === 2));

  // Tour: every moth, every boss and every attack.
  const go = n => page.evaluate(n => { const g = mothfall.game; Object.assign(g, { night: n, bossDone: false, moths: [], dust: [], falling: [], boss: null, beams: [] }); g.safe = true; g.startNight(); while (g.stars.length < 4) g.addStar(); }, n);
  for (const [n, s] of [[2, 11], [5, 9], [7, 9], [8, 12]]) { await go(n); await step(s, false); await shot(`12-night${n}`); }
  await page.evaluate(() => { const g = mothfall.game; g.moths = []; g.dust = []; ['dusty', 'needle', 'puff', 'snatcher', 'weaver', 'eclipse'].forEach((t, i) => { const m = g.addMoth(t, 0, 0); m.seat = g.seatAt(i, 6, 'block'); m.state = 'seated'; m.hp = m.max = 1e6; if (i === 2) m.star = 12; }); g.tight = true; g.diveIn = 99; });
  await step(.5, false); await shot('13-gathered'); await G(() => mothfall.game.swap());
  for (const key of ['lampeater', 'hundredfoot', 'mooneater']) {
    await page.evaluate(key => { const M = mothfall, g = M.game; Object.assign(g, { night: 9, wave: 0, waves: [{}], moths: [], dust: [], boss: null, beams: [], phase: 'boss' }); g.owned = {}; g.stats = g.computeStats(); g.bossKey = () => key; g.spawnBoss(); for (let i = 0; i < 260; i++) M.update(1 / 60); M.calm(); M.draw(); }, key);
    await shot(`14-${key}`);
    const bad = await page.evaluate(([key]) => { const M = mothfall, g = M.game, bad = []; for (const a of Object.keys(ATTACKS)) { const B = g.boss; for (const p of B.parts) p.hp = p.max; g.dust = []; B.act = ATTACKS[a](g, B); B.wait = 0; let n = 0; for (let i = 0; i < 240 && g.boss; i++) { for (const p of B.parts) p.hp = Math.max(p.hp, p.max * .95); B.phase = 2; M.update(1 / 60); n = Math.max(n, g.dust.length + g.beams.length + g.moths.length + (B.charge ? 1 : 0)); } if (!n && !(a === 'eyes' && key !== 'mooneater') && !(a === 'shed' && key !== 'hundredfoot')) bad.push(a); } return bad; }, [key]);
    check(`${key}: every attack happens`, !bad.length, bad.join());
    await page.evaluate(() => { const g = mothfall.game; g.dust = []; g.moths = []; g.beams = []; g.boss.act = ATTACKS.beams(g, g.boss); g.boss.wait = 0; }); await step(key === 'mooneater' ? 1.2 : .6, false); if (key === 'mooneater') await shot('15-beams');
    await page.evaluate(() => { const M = mothfall, g = M.game; M.calm(); for (let i = 0; i < 40 && g.boss; i++) { for (const p of [...g.boss.parts]) if (g.boss && p.hp > 0 && !p.shut) g.hurtPart(p, 1e6); } for (let i = 0; i < 8; i++) M.update(1 / 60); M.draw(); });
    if (key === 'hundredfoot') await shot('16-bossdown');
    check(`${key} can be beaten`, await G(() => !mothfall.game.boss && mothfall.game.bossDone));
  }
  // The dawn, flying on, then the end.
  check('night 9 brings the dawn', await until('over', 30)); await page.waitForTimeout(100); await shot('17-won'); await fits('won', name === 'sideways');
  await press('[data-action=flyon]'); await press('.gift >> nth=0'); check('the run flies on', await G(() => mothfall.game.night === 10 && mothfall.app === 'playing'));
  await page.evaluate(() => { const M = mothfall, g = M.game; g.safe = false; g.stats.glass = g.ship.glass = 0; for (let i = 0; i < 9000 && M.app === 'playing'; i++) { if (i > 300) { g.ship.hurt = 0; g.hit(); } M.update(1 / 60); } M.draw(); });
  check('the run ends', await G(() => mothfall.app === 'over')); await shot('18-over'); await fits('over', name === 'sideways');
  check('best is saved, the run is gone', await G(() => JSON.parse(localStorage['mothfall-best']).normal > 0 && localStorage['mothfall-run'] === 'null'));

  // Signed in (a stand-in account; real Google sign-in can't run headless).
  await page.evaluate(() => { const a = mothfall.arcade; a.user = { id: 'x' }; a.name = '<b>Tester'; a.post = async () => true; a.standing = async () => ({ rank: 3, of: 12 }); a.sync = async d => d; });
  await press('[data-action=menu]'); check('a name is only ever text', await page.textContent('#who') === '<b>Tester'); await shot('19-signed-in'); await fits('signed-in menu', name === 'sideways');
  await press('[data-action=daily]'); const seed = await G(() => mothfall.game.seed); check('daily seed', /^SKY\d{8}$/.test(seed), seed);
  await page.evaluate(() => { const M = mothfall; for (let i = 0; i < 900 && M.app === 'playing'; i++) { M.game.ship.hurt = 0; M.game.hit(); M.update(1 / 60); } }); await page.waitForTimeout(150);
  check('rank shows', /#3 of 12/.test(await page.textContent('#panel'))); await press('[data-action=menu]');
  await press('[data-action=seedscreen]'); await page.fill('#seedIn', ' moon 42'); await press('[data-action=playseed]'); check('typed seed forgives', await G(() => mothfall.game.seed === 'MOON42'));
  await page.goBack(); check('Back pauses', await G(() => mothfall.app === 'paused')); await page.goBack(); check('Back again: the menu', await G(() => mothfall.app === 'menu'));

  // In real time: is it smooth when busy? And turning the phone mid-game.
  await press('[data-action=play]'); await G(() => { const g = mothfall.game; g.night = 8; g.safe = true; g.startNight(); mothfall.manual = false; });
  await page.waitForTimeout(5000);
  const gaps = await G(() => new Promise(done => { const g = []; let l = performance.now(); (function f() { const n = performance.now(); g.push(n - l); l = n; g.length < 120 ? requestAnimationFrame(f) : done(g.sort((a, b) => a - b)); })(); }));
  console.log(`     [${name}] frame gap: median ${gaps[60].toFixed(1)} ms, worst ${gaps[119].toFixed(0)} ms`);
  await page.setViewportSize({ width: V.height, height: V.width }); await page.waitForTimeout(600);
  check('turning the screen keeps the run', await G(() => { const { game: g, view: v, app } = mothfall; return app === 'playing' && g.w === v.W && g.ship.x <= g.w && g.moths.every(m => m.state === 'dive' || !m.seat || m.seat.x < g.w); })); await shot('20-turned');
  check('no page errors', !errors.length, errors.join(' | '));
  await ctx.close();
}

server.listen(PORT, '127.0.0.1', async () => {
  const browser = await chromium.launch();
  const phone = { isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
  const parts = [['phone', { viewport: { width: 390, height: 844 }, ...phone }], ['sideways', { viewport: { width: 844, height: 390 }, ...phone }], ['desktop', { viewport: { width: 1280, height: 720 } }]].filter(p => !process.argv[2] || p[0] === process.argv[2]);
  for (const r of await Promise.allSettled(parts.map(([n, o]) => part(browser, n, o)))) if (r.status === 'rejected') { failed++; console.log('FAIL', r.reason.message); }
  await browser.close(); server.close();
  console.log(failed ? failed + ' failed' : 'all good'); process.exit(failed ? 1 : 0);
});
