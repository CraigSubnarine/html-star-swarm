// Rules and balance check: node tools/check.js [runs]. Loads the plain scripts and lets a bot play whole runs.
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const src = f => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8');
vm.runInThisContext(src('rules.js') + '\n;globalThis.R = { Game, UPGRADES, PAIRS, MOTHS, BOSSES, BOOK, ATTACKS, LEVELS, NIGHTS, nightWaves, seeded, trace, along };');
vm.runInThisContext(src('icons.js') + '\n;globalThis.ICONS_ = ICONS;');
const bot = (globalThis.along = R.along, require('./bot.js')), { Game, UPGRADES, PAIRS, BOOK, ATTACKS, BOSSES, MOTHS, nightWaves, seeded } = R;

// Content: everything named somewhere exists elsewhere.
for (const p of Object.values(PAIRS)) for (const k of p.of) assert(UPGRADES[k], k);
for (const k of Object.keys(UPGRADES)) assert(ICONS_[k], 'icon for ' + k);
for (const [b, phases] of Object.entries(BOOK)) { assert(BOSSES[b]); for (const a of phases.flat()) assert(ATTACKS[a], a); }
// The seed decides the nights, offers and bosses.
for (let n = 1; n < 20; n++) {
  const a = nightWaves('ABC', n);
  assert.deepStrictEqual(a, nightWaves('ABC', n));
  for (const w of a) for (const g of w.groups) for (const t of g.types) assert(MOTHS[t], t);
}
assert(Array.from({ length: 40 }, (_, i) => nightWaves('S' + i, 1)).every(ws => ws[0].groups.some(g => g.caged >= 0)), 'night 1 always opens with a star to rescue');

const quiet = (o = {}) => { const g = new Game({ seed: 'T', rand: seeded('r'), ...o }); g.phase = 'test'; g.events = []; return g; };
const run = (g, s) => { for (let i = 0; i < s * 60; i++) g.update(1 / 60); };
{ // a knocked star is carried off, and comes back when that moth falls
  const g = quiet(); g.addStar(); g.stars[0].safe = 0; g.ship.cool = g.stars[0].cool = 1e9; // hold fire
  const m = g.addMoth('dusty', 200, 100); m.seat = g.seatAt(0, 4, 'block'); m.state = 'seated';
  run(g, .2); g.knock(g.stars[0]); assert.equal(g.stars.length, 0);
  for (let i = 0; i < 600 && !m.star; i++) g.update(1 / 60);
  assert(m.star > 0, 'moth took the star');
  g.hurt(m, 99); assert.equal(g.falling.length, 1);
  for (let i = 0; i < 1200 && g.falling.length; i++) { g.steer(g.falling[0].x); g.update(1 / 60); }
  assert.equal(g.stars.length, 1, 'caught it again');
}
{ // a star held too long is lost
  const g = quiet(), m = g.addMoth('dusty', 200, 100); m.seat = g.seatAt(0, 4, 'block'); m.state = 'seated'; m.star = 1;
  run(g, 6); assert.equal(g.moths.length, 0); assert(g.events.some(e => e.type === 'lost'));
}
{ // a snatcher steals
  const g = quiet(); g.addStar(); g.stars[0].safe = 0; g.ship.cool = g.stars[0].cool = 1e9; // hold fire
  const m = g.addMoth('snatcher', g.stars[0].x, 300); m.seat = g.seatAt(0, 4, 'block'); m.state = 'seated'; g.dive(m);
  for (let i = 0; i < 600 && !m.star; i++) g.update(1 / 60);
  assert(m.star && !g.stars.length, 'snatched');
}
{ // closed wings bounce bolts, flames run out, glass blocks
  const g = quiet(), m = g.addMoth('eclipse', 200, 100); m.closed = true; g.hurt(m, 50); assert.equal(m.hp, m.max);
  g.owned.glass = 1; g.stats = g.computeStats(); g.ship.glass = 1;
  g.hit(); assert.equal(g.flames, 4); g.ship.hurt = 0;
  for (let i = 0; i < 4; i++) { g.hit(); g.hit(); g.ship.hurt = 0; } assert.equal(g.state, 'over');
}
{ // moonbeams and rain always leave somewhere to stand
  for (const [w, h] of [[420, 900], [860, 470]]) for (let k = 0; k < 40; k++) {
    const g = quiet({ w, h }); g.night = 9; g.spawnBoss(); g.ship.x = 20 + k / 40 * (w - 40);
    const it = ATTACKS.beams(g, g.boss); it.next();
    let free = 0; for (let x = 18; x < w - 18; x += 4) if (g.beams.every(b => Math.abs(b.x - x) > b.w / 2 + 8)) free++;
    assert(free > 5, 'beams leave room');
  }
}
{ // a save brings the run back
  const g = quiet(); g.score = 1234; g.owned = { twin: 1, spare: 1 }; g.addStar(); const s = JSON.parse(JSON.stringify(g.toSave()));
  const b = new Game({ seed: s.seed, level: s.level, save: s });
  assert(b.night === 1 && b.state === 'play' && b.score === 1234 && b.stars.length === 1 && b.stats.bolts === 2);
}
{ // no night ever gets stuck: a player who can't be hurt always gets through
  const g = new Game({ seed: 'STUCK', w: 840, h: 470, rand: seeded('z') }); g.safe = true;
  bot.play(g, { max: 1500 }); assert.equal(g.state, 'won', `stuck on night ${g.night}, ${g.phase}`);
}
{ // the same seed and the same play give the same run
  const play = () => { const g = new Game({ seed: 'SAME', rand: seeded('x') }); bot.play(g, { skill: 1, max: 200 }); return [g.score, g.night, g.kills]; };
  assert.deepStrictEqual(play(), play());
}
// Balance: two bots, upright and wide, each setting in its own process.
const runs = +process.argv[2] || 24, sets = [['easy', .5], ['normal', .5], ['normal', 1], ['hard', 1]].flatMap(l => [['tall', 420, 900], ['wide', 840, 470]].map(f => [...l, ...f]));
if (process.argv[3] === undefined) {
  console.log('rules ok');
  const { spawn } = require('child_process'), left = [...sets.keys()], many = Math.min(4, Math.max(1, require('os').availableParallelism() >> 1));
  const next = () => { const i = left.shift(); if (i !== undefined) spawn(process.execPath, [__filename, runs, i], { stdio: 'inherit' }).on('exit', c => { if (c) process.exitCode = 1; next(); }); };
  for (let i = 0; i < many; i++) next();
} else {
  const [level, skill, shape, w, h] = sets[+process.argv[3]], end = Array(11).fill(0), times = {}, hits = {};
  let won = 0, score = 0, mins = 0;
  for (let i = 0; i < runs; i++) {
    const g = new Game({ seed: 'B' + i, level, w, h, rand: seeded('b' + i) });
    bot.play(g, { skill, times, hits });
    if (g.state === 'won') won++; else end[g.night]++;
    score += g.score / runs; mins += g.t / 60 / runs;
  }
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  console.log(`${level} skill ${skill} ${shape}: won ${Math.round(won / runs * 100)}%, fell on night ${end.slice(1, 10).join(' ')}, score ${Math.round(score)}, ${mins.toFixed(1)} min | ${Object.entries(times).map(([k, v]) => `${k} ${avg(v).toFixed(0)}s`).join(', ')} | ${Object.entries(hits).sort().map(([k, v]) => `${k} ${v}`).join(', ')}`);
}
