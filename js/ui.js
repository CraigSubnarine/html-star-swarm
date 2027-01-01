// Input, menus, saves and the frame loop. Rules in rules.js, drawing in view.js, sound in sound.js.
const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('mothfall-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mothfall-' + k, JSON.stringify(v)); } catch {} },
};
const settings = { sound: true, music: true, shake: !matchMedia('(prefers-reduced-motion: reduce)').matches, level: 'normal', steer: 1, ...store.get('settings', {}) };
if (!LEVELS[settings.level]) settings.level = 'normal';
const best = store.get('best', {}); // by board: easy, normal, hard, daily-<date>
const seen = store.get('seen', {}); // tips already shown
Object.assign(Sound.on, { sound: settings.sound, music: settings.music });

let game = null, app = 'menu', screen = 'main', back = 'main', result = null, offers = [], lit = [];
let run = { daily: false, typed: false }; // what kind of run this is
let manual = false, bannerT = 0, tipT = 0, overT = 0;
const today = () => new Date().toISOString().slice(0, 10);
const num = n => Math.round(n).toLocaleString('en');
const boardOf = () => run.typed ? null : run.daily ? 'daily-' + run.daily : game.level;

// ---- runs ----
function start(kind, seed) {
  const daily = kind === 'daily' && today();
  run = { daily, typed: kind === 'seed' };
  begin(new Game({ seed: daily ? 'SKY' + daily.replaceAll('-', '') : seed || newSeed(), level: daily ? 'normal' : settings.level, w: view.W, h: view.H }));
  keep();
}
const newSeed = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
function begin(g) {
  game = g; result = null; fx = []; app = 'playing'; tipT = bannerT = 0; $('tip').textContent = '';
  if (!history.state?.inGame) history.pushState({ inGame: true }, '');
  layout(game); show(null); hud(true);
  if (game.state === 'choice') choose();
}
function resumeRun() { const s = store.get('run', null); if (!s?.seed || !LEVELS[s.level]) return; run = { daily: s.daily, typed: s.typed }; begin(new Game({ seed: s.seed, level: s.level, w: view.W, h: view.H, save: s })); }
function keep() { store.set('run', { ...game.toSave(), ...run }); } // a run waits at the start of its night
function choose() { app = 'choice'; offers = game.offers(); lit = []; keep(); show('choice'); }
function take(key) {
  lit = game.pick(key); Sound.play({ type: 'pick' });
  game.goOn(); keep(); app = 'playing'; show(null); hud(true);
  if (lit.length) setTimeout(() => app === 'playing' && tip(`${PAIRS[lit[0]].name}! ${PAIRS[lit[0]].text}`, 4), manual ? 0 : 1800);
}
function finish(won) {
  app = 'over'; store.set('run', null);
  const board = boardOf(), mine = result = { won, score: game.score, newBest: !!board && game.score > (best[board] || 0), rank: null };
  if (mine.newBest) { best[board] = game.score; store.set('best', best); }
  show('over');
  if (board) arcade.post(game.score, board, game.seed).then(async ok => {
    if (!ok) return;
    if (LEVELS[board]) store.set('posted', { ...store.get('posted', {}), [board]: Math.max(game.score, store.get('posted', {})[board] || 0) });
    mine.rank = await arcade.standing(board);
    if (screen === 'over' && result === mine) show('over');
  });
}

// ---- events from the rules ----
const MOTH_TIPS = { needle: 'Needles shake, then dart straight at you', puff: 'Puffs take a few hits', snatcher: 'Snatchers dive to steal your stars', weaver: 'Weavers drop silk. It slows you down', eclipse: 'Eclipse moths open their wings to shoot. Hit them then' };
function tell(key, text, t) { if (seen[key]) return false; seen[key] = true; store.set('seen', seen); tip(text, t); return true; }
function tip(text, t = 4.5) { const s = document.createElement('span'); s.textContent = text; $('tip').replaceChildren(s); tipT = t; }
function banner(text, small = '', t = 1.8) { $('banner').textContent = text; if (small) { const s = document.createElement('small'); s.textContent = small; $('banner').append(s); } bannerT = t; }
function drain() {
  for (const e of game.events.splice(0)) {
    showEvent(e, game); Sound.play(e);
    if (e.type === 'night') { banner(`Night ${e.night}`, e.night % 3 ? '' : 'Something big is out tonight'); if (e.night === 1) tell('drag', matchMedia('(pointer: coarse)').matches ? 'Drag anywhere to steer. The lantern fires by itself' : 'Steer with the mouse or arrow keys. The lantern fires by itself', 5); }
    else if (e.type === 'wave') {
      if (e.parade) banner('Moth parade', 'They won’t shoot. Get them all for a star', 2.2);
      else for (const k of Object.keys(MOTH_TIPS)) if (game.moths.some(m => m.type === k) && tell(k, MOTH_TIPS[k])) break;
    }
    else if (e.type === 'parade') banner(e.perfect ? 'Perfect!' : `${e.got} of ${e.of}`, e.perfect ? 'A star comes down to you' : '', 1.6);
    else if (e.type === 'caught') { if (e.n) tell('tap', matchMedia('(pointer: coarse)').matches ? 'Tap to pull your stars in front as a shield. Tap again to spread them' : 'Click or press Space to pull your stars in front. Again to spread them', 6); }
    else if (e.type === 'freed') tell('catch', 'Get under the star to catch it');
    else if (e.type === 'snatched') tell('stolen', 'They took your star! Shoot that moth before its ring runs out', 5);
    else if (e.type === 'boss') banner(e.name, e.line, 2.6);
    else if (e.type === 'bossdown') banner('Lights back on!', 'One flame relit', 2.2);
    else if (e.type === 'choice') choose();
    else if (e.type === 'won') finish(true);
    else if (e.type === 'over') { overT = 1.3; store.set('run', null); }
    else if (e.type === 'hit') navigator.vibrate?.(60);
  }
  if (!seen.cage && game.moths.some(m => m.star > 0 && m.star < 90)) tell('cage', 'One of them has a star. Shoot that moth to free it', 5);
}
let shown = {};
function hud(all) {
  if (all) shown = {};
  const set = (k, v, fn) => { if (shown[k] !== v) { shown[k] = v; fn(v); } };
  set('score', game.score, v => { $('score').textContent = num(v); });
  set('mult', game.mult, v => { $('mult').textContent = `×${v}`; });
  set('night', game.night, v => { $('where').textContent = `Night ${v}`; });
  set('flames', game.flames + '/' + game.stats.flames, () => { $('flames').innerHTML = Array.from({ length: game.stats.flames }, (_, i) => ICONS.flame.replace('<svg', `<svg class="${i < game.flames ? '' : 'out'}"`)).join(''); $('flames').setAttribute('aria-label', `${game.flames} of ${game.stats.flames} flames`); });
  set('boss', game.boss?.name || '', v => { $('bossBar').hidden = !v; $('bossName').textContent = v; });
  if (game.boss) set('bar', Math.round(game.bossLeft * 200), v => { $('bossBar').querySelector('i').style.width = v / 2 + '%'; });
}

// ---- the loop ----
function update(dt) {
  if (app === 'playing') {
    const dir = (held.has('arrowright') || held.has('d')) - (held.has('arrowleft') || held.has('a'));
    if (dir) game.steer(game.ship.x + dir * 60); else if (keyed) { keyed = false; game.steer(game.ship.x); }
    if (dir) keyed = true;
    game.update(dt); drain();
    if (game && app === 'playing') hud();
    if (overT > 0 && (overT -= dt) <= 0) finish(false);
  }
  if (app !== 'paused') {
    if (bannerT > 0 && (bannerT -= dt) <= 0) $('banner').textContent = '';
    if (tipT > 0 && (tipT -= dt) <= 0) $('tip').textContent = '';
  }
}
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (manual) return;
  // Small steps, so a slow phone never lets a bolt jump over a moth.
  for (let left = dt; left > 1e-4; left -= 1 / 60) update(Math.min(left, 1 / 60));
  draw(app === 'menu' ? null : game, app === 'paused' ? 0 : dt, settings.shake);
  Sound.music(app === 'menu' ? null : game?.boss ? 'boss' : Math.floor((game.night - 1) / 3) % 3, app !== 'playing' && app !== 'menu');
}

// ---- input: a finger anywhere steers by how far it moves, so it never covers the lantern ----
const held = new Set(); let keyed = false, finger = null;
const onMenu = e => e.target.closest?.('button, a, input, #ui, dialog');
addEventListener('pointerdown', e => {
  if (app !== 'playing' || onMenu(e)) return;
  if (e.pointerType === 'mouse') { game.steer((e.clientX - view.x) / view.s); game.swap(); return; }
  if (finger) { game.swap(); return; } // a second finger: a tap
  finger = { id: e.pointerId, x: e.clientX, far: 0, t: performance.now() };
});
addEventListener('pointermove', e => {
  if (app !== 'playing') return;
  if (e.pointerType === 'mouse') { if (!onMenu(e)) game.steer((e.clientX - view.x) / view.s); return; }
  if (finger?.id !== e.pointerId) return;
  const dx = e.clientX - finger.x; finger.x = e.clientX; finger.far += Math.abs(dx);
  game.steer(game.ship.tx + dx / view.s * 1.25 * settings.steer);
});
addEventListener('pointerup', e => { Sound.unlock(); if (finger?.id !== e.pointerId) return; if (app === 'playing' && finger.far < 12 && performance.now() - finger.t < 260) game.swap(); finger = null; });
addEventListener('pointercancel', e => { if (finger?.id === e.pointerId) finger = null; });
addEventListener('keydown', e => {
  Sound.unlock();
  if (e.target.closest?.('input, textarea, dialog')) return;
  const k = e.key.toLowerCase();
  if (k === 'escape' || k === 'p') return app === 'playing' ? pause() : app === 'paused' ? resume() : null;
  if (app !== 'playing') return;
  held.add(k);
  if (k === ' ' && !e.repeat) { e.preventDefault(); game.swap(); }
  if (k.startsWith('arrow')) e.preventDefault();
});
addEventListener('keyup', e => held.delete(e.key.toLowerCase()));
addEventListener('blur', () => { held.clear(); finger = null; });
addEventListener('contextmenu', e => { if (!e.target.closest('input, textarea')) e.preventDefault(); });
$('pauseBtn').innerHTML = ICONS.pause;
$('pauseBtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); pause(); });
$('pauseBtn').addEventListener('click', e => { if (!e.detail) pause(); });

function pause() { if (app !== 'playing' || game.state === 'over') return; app = 'paused'; held.clear(); finger = null; show('pause'); }
function resume() { app = 'playing'; show(null); }
function toMenu() { app = 'menu'; game = null; fx = []; $('banner').textContent = $('tip').textContent = ''; show('main'); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); held.clear(); } });
addEventListener('arcade-suggest', pause);
// The phone's Back button: pause first, then the menu, then leave.
addEventListener('popstate', () => {
  if (app === 'playing') { pause(); if (app === 'paused') history.pushState({ inGame: true }, ''); } else if (app !== 'menu') toMenu(); else if (screen !== 'main') show('main');
});
addEventListener('resize', () => layout(game));

// ---- accounts ----
const arcade = createArcade('html-star-swarm', () => { if (arcade.user) syncBest(); if (['main', 'over'].includes(screen)) show(screen); });
async function syncBest() {
  Object.assign(best, await arcade.sync(best)); store.set('best', best);
  const posted = store.get('posted', {});
  for (const b of Object.keys(LEVELS)) if (best[b] > (posted[b] || 0) && await arcade.post(best[b], b)) posted[b] = best[b];
  store.set('posted', posted);
  if (screen === 'main') show('main');
}

// ---- menus ----
const btn = (action, label, cls = '', art = '') => `<button data-action="${action}" class="${cls}">${ICONS[art] || ''}${label}</button>`;
// The nine nights as stars on a chart; the big ones are bosses.
function chart(night, done) {
  const pts = [[22, 58], [58, 30], [98, 44], [134, 64], [172, 34], [210, 52], [246, 70], [284, 42], [324, 24]], n = Math.min(night, 10), line = (a, c) => a.length > 1 ? `<path d="M${a.map(p => p.join(' ')).join('L')}" fill="none" stroke="${c}" stroke-width="2"/>` : '';
  return `<svg class="chart" viewBox="0 0 346 96" role="img" aria-label="Night ${night} of 9">${line(pts, 'rgb(247 220 154 / .25)')}${line(pts.slice(0, Math.min(9, done ? 9 : n)), '#ffc24d')}${pts.map(([x, y], i) => { const r = i % 3 === 2 ? 14 : 9, past = i + 1 < n || done, here = i + 1 === n && !done; return `<path d="${starPath(x, y, r)}" fill="${past ? '#ffc24d' : here ? '#fff3d1' : '#141c56'}" stroke="#f7dc9a" stroke-width="1.500"/>${here ? `<circle cx="${x}" cy="${y}" r="${r + 5}" fill="none" stroke="#fff3d1" stroke-dasharray="3 3"/>` : ''}<text x="${x}" y="${y + r + 14}">${i + 1}</text>`; }).join('')}</svg>`;
}
const owned = () => { const k = Object.keys(game.owned).filter(k => game.owned[k]); return k.length ? `<div class="owned">${k.map(u => `<span title="${UPGRADES[u].name}">${ICONS[u]}${game.owned[u] > 1 ? `<i>${game.owned[u]}</i>` : ''}</span>`).join('')}</div>` : ''; };
const pairsNow = () => Object.values(PAIRS).filter(p => p.of.every(k => game.owned[k])).map(p => `<p><b class="good">${p.name}</b> ${p.text}</p>`).join('');
function gift(k) {
  const u = UPGRADES[k], has = game.owned[k] || 0, pair = Object.values(PAIRS).find(p => p.of.includes(k) && !has), mate = pair?.of.find(o => o !== k), full = pair && game.owned[mate];
  return `<button class="gift" data-gift="${k}">${ICONS[k]}<span><b>${u.name}${has ? ' ' + 'I'.repeat(has + 1) : ''}</b><small>${u.text}</small>${pair ? `<small class="pair">${full ? `Lights ${pair.name}: ${pair.text}` : `Pairs with ${UPGRADES[mate].name}`}</small>` : ''}</span></button>`;
}
let boardTab = 'normal';
function show(name) {
  screen = name;
  $('ui').hidden = !name;
  $('hud').hidden = !(app === 'playing' || app === 'paused');
  if (!name) return;
  const saved = store.get('run', null), account = !arcade.online ? '' : arcade.user
    ? `<p class="dim">Playing as <b id="who"></b></p><div class="row">${btn('name', 'Change name')}${btn('signout', 'Sign out')}</div>` : btn('signin', 'Sign in with Google');
  const toggle = (key, label, locked) => `<button data-set="${key}" ${locked ? 'disabled' : ''}>${label}</button>`, onOff = v => v ? 'On' : 'Off';
  $('panel').innerHTML = {
    main: () => `<h1>Mothfall</h1><p class="dim">Best on ${LEVELS[settings.level].name}: <b class="good">${num(best[settings.level] || 0)}</b></p>
      ${saved ? btn('continue', `Continue night ${saved.night}`, 'primary', 'play') + btn('play', 'New run', 'half', 'star') : btn('play', 'Play', 'primary wide', 'play')}
      ${btn('daily', 'Daily sky', 'half', 'sun')}${btn('seedscreen', 'Play a seed', 'half', 'seed')}
      <div class="row">${btn('board', 'Scores', '', 'trophy')}${btn('settings', 'Settings', '', 'gear')}</div>${account}
      <a class="btn" href="../">${ICONS.home}Back to Arcade</a>`,
    settings: () => `<h2>Settings</h2>${toggle('level', 'Difficulty: ' + LEVELS[settings.level].name, app === 'paused')}${toggle('steer', 'Steering: ' + { .8: 'Slow', 1: 'Normal', 1.35: 'Fast' }[settings.steer])}
      ${toggle('sound', 'Sound: ' + onOff(settings.sound))}${toggle('music', 'Music: ' + onOff(settings.music))}${toggle('shake', 'Shake and flashes: ' + onOff(settings.shake))}${btn('help', 'How to play', '', 'help')}
      ${app === 'paused' ? '<p class="dim">Difficulty changes from the main menu.</p>' : ''}${btn('back', 'Back', 'primary')}`,
    help: () => `<h2>How to play</h2><div class="moths">${[['star', '<b>Stars</b> fight beside you. Each one raises your score multiplier'], ['ring', '<b>Tap</b> to gather them in front as a shield, or spread them wide'], ['flame', '<b>Flames</b> are your life. A hit star isn’t gone: shoot the moth that takes it']].map(([i, t]) => `${ICONS[i]}<span>${t}</span>`).join('')}
      ${Object.entries({ dusty: 'Loops down at you', ...MOTH_TIPS }).map(([k, t]) => `<img alt="" src="${mothPicture(k)}"><span><b>${MOTHS[k].name}</b><br>${t}</span>`).join('')}</div>${btn('helpback', 'Back', 'primary stuck')}`,
    seed: () => `<h2>Play a seed</h2><p class="dim">The same seed gives the same moths, gifts and bosses. These runs stay off the leaderboard.</p><input id="seedIn" maxlength="20" autocapitalize="characters" autocomplete="off" aria-label="Seed" placeholder="MOON42">${btn('playseed', 'Play', 'primary')}${btn('main', 'Back')}`,
    pause: () => `<h2>Paused</h2>${chart(game.night)}${owned()}${pairsNow()}<p class="dim">${LEVELS[game.level].name} · seed <b class="seed">${seedText()}</b></p>${btn('resume', 'Resume', 'primary')}<div class="row">${btn('settings', 'Settings', '', 'gear')}${btn('menu', 'Save and leave')}</div><p class="dim">You’ll be back at the start of night ${game.night}.</p>`,
    choice: () => `<h2>Night ${game.night} is over</h2>${chart(game.night + 1)}<p>Take one with you</p><div class="gifts">${offers.map(gift).join('')}</div>${owned()}`,
    over: () => { const r = result, board = boardOf(); return `<h2>${r.won ? 'The sky is whole again' : 'The lantern went out'}</h2>${chart(game.night, r.won)}<p class="big">${num(r.score)}</p>
      <p class="${r.newBest ? 'good' : 'dim'}">${!board ? 'Seed runs stay off the leaderboard' : r.newBest ? 'New best!' : 'Best ' + num(best[board] || 0)}</p>
      ${r.rank ? `<p>Leaderboard: #${r.rank.rank} of ${r.rank.of}</p>` : board && arcade.online && !arcade.user ? btn('signin', 'Sign in to join the leaderboard') : ''}
      <p class="dim">${game.rescued} stars caught · ${game.kills} moths · seed <b class="seed">${seedText()}</b></p>
      ${r.won ? btn('flyon', 'Keep flying', 'primary') : ''}<div class="row">${btn('again', r.won ? 'New run' : 'Play again', r.won ? '' : 'primary')}${btn('menu', 'Main menu')}</div>`; },
    board: () => `<h2>Leaderboard</h2><div class="row">${[...Object.entries(LEVELS).map(([k, v]) => [k, v.name]), ['daily', 'Daily']].map(([k, v]) => btn('tab-' + k, v, k === boardTab ? 'primary' : '')).join('')}</div><ol id="rows"><li>Loading…</li></ol>${btn('main', 'Back')}`,
    name: () => `<h2>Your name</h2><input id="nameIn" maxlength="20" aria-label="Your public name"><p class="dim" id="nameNote">Shown on leaderboards.</p>${btn('savename', 'Save', 'primary')}${btn('main', 'Back')}`,
  }[name]();
  $('panel').className = 'panel ' + name;
  if ($('who')) $('who').textContent = arcade.name || '';
  if (name === 'name') $('nameIn').value = arcade.name || '';
  if (name === 'board') loadBoard();
  $('ui').scrollTop = 0;
  if (!matchMedia('(pointer: coarse)').matches) $('panel').querySelector('.primary, .gift, button')?.focus({ preventScroll: true });
}
const seedText = () => game.seed.replace(/[^A-Z0-9]/g, '');
async function loadBoard() {
  const tab = boardTab, rows = await arcade.top(tab === 'daily' ? 'daily-' + today() : tab);
  if (screen !== 'board' || tab !== boardTab) return;
  const line = (a, b, me) => { const li = document.createElement('li'); if (me) li.className = 'me'; for (const text of [a, b]) { const s = document.createElement('span'); s.textContent = text; li.append(s); } return li; };
  $('rows').replaceChildren(...(!rows ? [line('Couldn’t load. Check your connection.', '')] : !rows.length ? [line('No scores yet. Be the first!', '')] : rows.map((r, i) => line(`${i + 1}. ${r.name}`, num(r.score), r.me))));
}
function playSeed() { const s = $('seedIn').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (s) start('seed', s); else $('seedIn').focus(); }
$('panel').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'seedIn') playSeed(); });
$('panel').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  Sound.unlock(); Sound.play({ type: 'tap' });
  const { set, gift: g, action: a } = b.dataset;
  if (set) {
    const next = { level: Object.keys(LEVELS), steer: [.8, 1, 1.35] }[set] || [true, false];
    settings[set] = next[(next.indexOf(settings[set]) + 1) % next.length];
    store.set('settings', settings); Object.assign(Sound.on, { sound: settings.sound, music: settings.music });
    show('settings'); return $('panel').querySelector(`[data-set=${set}]`).focus();
  }
  if (g) return take(g);
  if (a === 'play') start('play'); else if (a === 'daily') start('daily'); else if (a === 'continue') resumeRun();
  else if (a === 'again') run.daily ? start('daily') : start(run.typed ? 'seed' : 'play', run.typed ? game.seed : null);
  else if (a === 'flyon') { game.state = 'choice'; choose(); }
  else if (a === 'resume') resume(); else if (a === 'menu') toMenu(); else if (a === 'main') show('main');
  else if (a === 'settings') { back = screen; show('settings'); } else if (a === 'back') show(back);
  else if (a === 'help') show('help'); else if (a === 'helpback') show('settings');
  else if (a === 'seedscreen') { show('seed'); $('seedIn').focus(); } else if (a === 'playseed') playSeed();
  else if (a === 'board') { boardTab = settings.level; show('board'); } else if (a.startsWith('tab-')) { boardTab = a.slice(4); show('board'); }
  else if (a === 'signin') arcade.signIn(); else if (a === 'signout') arcade.signOut(); else if (a === 'name') show('name');
  else if (a === 'savename') { const error = await arcade.rename($('nameIn').value); if (error) { if ($('nameNote')) $('nameNote').textContent = error; } else show('main'); }
});

layout(null); show('main');
document.fonts?.load('20px Macondo').catch(() => {});
requestAnimationFrame(frame);
// For the playtest.
window.mothfall = { update, draw: () => draw(app === 'menu' ? null : game, 1 / 60, false), get game() { return game; }, get app() { return app; }, get view() { return view; }, arcade, calm() { fx = []; flash = 0; view.shake = 0; }, set manual(v) { manual = v; }, choose, best };
