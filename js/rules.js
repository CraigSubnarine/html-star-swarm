// Mothfall's rules: the run, the moths, the stars, the bosses. No page code, so tools/check.js can play it in Node.
// The view and the sounds read `events` (drained every frame by ui.js).

function hash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
function seeded(s) { // mulberry32
  let a = hash(s);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

const LEVELS = {
  easy: { name: 'Easy', flames: 5, shot: .78, rate: .65, hp: .85 },
  normal: { name: 'Normal', flames: 4, shot: 1, rate: 1, hp: 1 },
  hard: { name: 'Hard', flames: 3, shot: 1.15, rate: 1.25, hp: 1.2 },
};
const NIGHTS = 9; // a boss every third night; the third boss brings the dawn

// r: hit circle. rows: who sits at the top of the formation (higher = further back). gap: distance between moths flying in.
const MOTHS = {
  dusty: { name: 'Dusty', hp: 1, r: 13, pts: 50, rows: 0 },
  needle: { name: 'Needle', hp: 1, r: 12, pts: 80, rows: 1 },
  puff: { name: 'Puff', hp: 4, r: 18, pts: 150, rows: 3 },
  snatcher: { name: 'Snatcher', hp: 2, r: 14, pts: 120, rows: 2 },
  weaver: { name: 'Weaver', hp: 2.5, r: 15, pts: 130, rows: 2 },
  eclipse: { name: 'Eclipse', hp: 2.5, r: 15, pts: 180, rows: 3 },
};

// max: how many times it can be picked. Text says what one more does.
const UPGRADES = {
  twin: { name: 'Twin Wick', max: 2, text: 'The lantern fires one more bolt side by side' },
  quick: { name: 'Quick Match', max: 3, text: 'The lantern fires 22% faster' },
  hot: { name: 'Hot Core', max: 3, text: 'Every bolt hits 30% harder' },
  long: { name: 'Long Flame', max: 2, text: 'Lantern bolts pass through one more moth' },
  cinder: { name: 'Cinders', max: 2, text: 'Moths burst when they fall and singe the ones nearby' },
  hop: { name: 'Skipping Spark', max: 2, text: 'A lantern bolt that hits skips on to another moth' },
  bright: { name: 'Bright Company', max: 2, text: 'Your stars fire 40% faster' },
  seek: { name: 'Keen Eyes', max: 1, text: "Your stars' bolts bend towards moths" },
  burn: { name: 'Hot Stars', max: 1, text: 'Moths that touch a star burn up, and the star stays' },
  arms: { name: 'Open Arms', max: 1, text: 'Falling stars drift to you' },
  ring: { name: 'Warm Welcome', max: 1, text: 'Catching a star clears the dust around you' },
  spare: { name: 'Room for One More', max: 2, text: 'Keep one more star, and one joins you now' },
  glass: { name: 'Glass Chimney', max: 2, text: 'Blocks one hit each night' },
  tall: { name: 'Taller Lantern', max: 2, text: 'One more flame, lit now' },
  calm: { name: 'Lavender Oil', max: 2, text: 'Moth dust falls 15% slower' },
  flare: { name: 'Flare', max: 2, text: 'Every 24 moths, a flash clears the dust and hurts every moth. Again: every 14' },
  oil: { name: 'Lamp Oil', max: 99, text: 'Relight two flames' },
};
// Owning both halves lights a pair.
const PAIRS = {
  wildfire: { name: 'Wildfire', of: ['cinder', 'hop'], text: 'Bursts reach much further' },
  lighthouse: { name: 'Lighthouse', of: ['twin', 'long'], text: 'Every 8th shot is a great beam' },
  nova: { name: 'Nova', of: ['burn', 'bright'], text: 'A star knocked loose goes off like a firework' },
  flashbang: { name: 'Flash Glass', of: ['flare', 'glass'], text: 'Breaking the chimney sets off a Flare' },
  reunion: { name: 'Reunion', of: ['arms', 'ring'], text: 'A welcome also hurts moths near you' },
};

const BOSSES = {
  lampeater: { name: 'The Lampeater', line: 'It has swallowed every lamp in town', hp: 66 },
  hundredfoot: { name: 'Old Hundredfoot', line: 'Shoot it down piece by piece', hp: 62 },
  mooneater: { name: 'The Moon Eater', line: 'Put out its eyes first', hp: 98 },
};

// A smooth line through points, walked by distance.
function trace(pts) {
  const out = [{ x: pts[0][0], y: pts[0][1], d: 0 }];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, e] = [pts[i - 1] || pts[i], pts[i], pts[i + 1], pts[i + 2] || pts[i + 1]];
    for (let k = 1; k <= 14; k++) {
      const t = k / 14, t2 = t * t, t3 = t2 * t;
      const at = n => .5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - e[n]) * t2 + (3 * b[n] - a[n] - 3 * c[n] + e[n]) * t3);
      const x = at(0), y = at(1), p = out[out.length - 1];
      out.push({ x, y, d: p.d + Math.hypot(x - p.x, y - p.y) });
    }
  }
  return out;
}
function along(path, d) {
  if (d <= 0) return path[0];
  const end = path[path.length - 1];
  if (d >= end.d) return end;
  let lo = 0, hi = path.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path[m].d <= d) lo = m; else hi = m; }
  const a = path[lo], b = path[hi], t = (d - a.d) / (b.d - a.d || 1);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
// Ways in, as fractions of the width and of the height above the lantern. Each can be mirrored.
const ENTRIES = [
  [[-.12, .12], [.22, .42], [.55, .62], [.82, .5], [.74, .28], [.5, .3]],
  [[.3, -.12], [.28, .3], [.5, .6], [.8, .62], [.88, .38], [.66, .24]],
  [[-.12, .62], [.25, .58], [.5, .4], [.42, .2], [.24, .26], [.34, .46], [.55, .36]],
  [[.5, -.12], [.5, .22], [.16, .36], [.14, .6], [.42, .64], [.56, .4]],
  [[1.1, -.08], [.7, .2], [.2, .26], [.12, .5], [.4, .58], [.62, .38]],
];
// Parades fly right through and never form up.
const PARADES = [
  [[-.12, .2], [.3, .3], [.7, .62], [.9, .4], [.68, .2], [.4, .45], [.14, .62], [-.15, .4]],
  [[.25, -.12], [.25, .4], [.5, .66], [.75, .4], [.5, .2], [.25, .42], [.3, .66], [1.15, .6]],
  [[-.12, .55], [.2, .3], [.4, .58], [.6, .28], [.8, .58], [1.15, .25]],
];

class Game {
  // opts: seed, level, w, h (the field; change them with resize()), rand (for repeatable tests), save (from toSave())
  constructor({ seed, level = 'normal', w = 420, h = 800, rand = Math.random, save = null }) {
    Object.assign(this, { seed: String(seed), level, diff: LEVELS[level], w, h, rand });
    this.events = [];
    this.t = 0; this.stop = 0;
    this.night = 1; this.score = 0; this.kills = 0; this.rescued = 0;
    this.owned = {};
    this.moths = []; this.bolts = []; this.dust = []; this.silk = []; this.falling = []; this.beams = [];
    this.boss = null;
    this.ship = { x: w / 2, tx: w / 2, y: 0, hurt: 0, snare: 0, cool: 0, glass: 0, shots: 0, flare: 0, lean: 0 };
    this.stars = []; this.tight = false; this.nextId = 1;
    this.stats = this.computeStats();
    this.flames = this.stats.flames;
    this.resize(w, h);
    if (save) {
      Object.assign(this, { night: save.night, score: save.score, kills: save.kills, rescued: save.rescued, owned: { ...save.owned } });
      this.stats = this.computeStats();
      this.flames = save.flames;
      for (let i = 0; i < save.stars; i++) this.addStar();
    }
    this.startNight();
    if (save?.choosing) this.state = 'choice';
  }
  // Kept when a night starts and when a gift is waiting to be picked.
  toSave() { const { seed, level, night, score, kills, rescued, owned, flames } = this; return { seed, level, night, score, kills, rescued, owned, flames, stars: this.stars.length, choosing: this.state !== 'play' }; }

  resize(w, h) {
    const kx = w / this.w;
    this.w = w; this.h = h;
    this.wide = w > h;
    this.pace = this.wide ? .64 : 1; // less height to fall through, so everything falls slower
    this.ship.y = this.wide ? h - 62 : h * .8; // upright, the thumb gets the strip below
    this.air = this.ship.y;
    this.ship.x = clamp(this.ship.x * kx, 20, w - 20); this.ship.tx = this.ship.x;
    for (const m of this.moths) if (m.seat) { Object.assign(m.seat, this.seatAt(m.seat.i, m.seat.n, m.seat.shape)); m.x *= kx; if (m.state !== 'seated') { m.state = 'home'; m.path = null; } }
    for (const o of [...this.falling, ...this.dust, ...this.bolts, ...this.stars, ...this.silk]) o.x *= kx;
  }
  emit(type, o = {}) { this.events.push({ type, ...o }); }

  computeStats(own = this.owned) {
    const n = k => own[k] || 0, pair = k => PAIRS[k].of.every(n);
    return {
      bolts: 1 + n('twin'), every: .24 / 1.22 ** n('quick'), dmg: 1 + .3 * n('hot'), pierce: n('long'), hop: n('hop'),
      cinder: n('cinder') * .7, cinderR: pair('wildfire') ? 92 : 54,
      starEvery: .5 / 1.4 ** n('bright'), seek: n('seek'), burn: n('burn'), arms: n('arms'), ring: n('ring'),
      maxStars: 4 + n('spare'), glass: n('glass'), flames: this.diff.flames + n('tall'), dust: .85 ** n('calm'), flare: n('flare') && (n('flare') > 1 ? 14 : 24),
      lighthouse: pair('lighthouse'), nova: pair('nova'), flashbang: pair('flashbang'), reunion: pair('reunion'),
    };
  }
  get mult() { return 1 + this.stars.length; }
  get tough() { return this.diff.hp * (1 + .22 * (this.night - 1)); }
  get isBossNight() { return this.night % 3 === 0; }

  // ---- the nights ----
  startNight() {
    this.state = 'play'; this.phase = 'intro'; this.wait = 1.7; this.wave = -1;
    this.waves = nightWaves(this.seed, this.night);
    this.ship.glass = this.stats.glass;
    this.diveIn = 2; this.fireIn = 1.5; this.waveT = 0;
    this.emit('night', { night: this.night });
  }
  bossKey() {
    const loop = Math.floor((this.night - 1) / 9), i = this.night / 3 - 1 - loop * 3;
    const order = seeded(`${this.seed}/bosses/${loop}`)() < .5 ? ['lampeater', 'hundredfoot'] : ['hundredfoot', 'lampeater'];
    return [...order, 'mooneater'][i];
  }
  nextWave() {
    this.wave++; this.waveT = 0;
    // Anyone left over from the last wave fights on without a seat.
    for (const m of this.moths) m.loose = true;
    const w = this.waves[this.wave];
    if (!w) { this.phase = this.isBossNight && !this.bossDone ? 'boss' : 'clear'; this.wait = this.phase === 'boss' ? 1.6 : .9; if (this.phase === 'boss') this.spawnBoss(); return; }
    this.phase = 'wave';
    this.emit('wave', { wave: this.wave, of: this.waves.length, parade: !!w.parade });
    if (w.parade) this.paradeLeft = this.paradeAll = w.groups.reduce((n, g) => n + g.types.length, 0), this.paradeGot = 0;
    const all = w.groups.flatMap(g => g.types), order = [...all.keys()].sort((a, b) => MOTHS[all[b]].rows - MOTHS[all[a]].rows);
    const seatNo = []; order.forEach((who, seat) => { seatNo[who] = seat; });
    let k = 0;
    for (const g of w.groups) {
      const pts = (w.parade ? PARADES : ENTRIES)[g.path].map(([x, y]) => [(g.flip ? 1 - x : x) * this.w, y * this.air]);
      const path = trace(pts);
      g.types.forEach((type, i) => {
        const m = this.addMoth(type, pts[0][0], pts[0][1]);
        m.state = w.parade ? 'parade' : 'enter'; m.path = path; m.d = -g.delay * 230 - i * 34;
        m.x = -99;
        if (!w.parade) m.seat = this.seatAt(seatNo[k], all.length, w.shape);
        if (g.caged === i) m.star = 99; // waits until it has settled
        k++;
      });
    }
  }
  seatAt(i, n, shape) {
    const cols = Math.min(this.wide ? 12 : 7, Math.max(4, n)), dx = this.wide ? Math.min(58, (this.w - 90) / cols) : Math.min(50, (this.w - 50) / cols), dy = this.wide ? 38 : 44;
    const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), c = i % cols - (inRow - 1) / 2, u = c / (cols / 2); // u: -1..1 across
    let x = c * dx, y = row * dy;
    if (shape === 'vee') y += (1 - Math.abs(u)) * dy * 1.1;
    else if (shape === 'arch') y += u * u * dy * 1.3;
    else if (shape === 'wings') x += (c < 0 ? -1 : 1) * dx * .45;
    else if (shape === 'steps') y += (i % 2) * dy * .5;
    else if (shape === 'wave') y += Math.sin(u * 4) * dy * .45 + dy * .4;
    return { i, n, shape, x: this.w / 2 + x, y: (this.wide ? 74 : 104) + y };
  }
  addMoth(type, x, y) {
    const T = MOTHS[type];
    const m = { id: this.nextId++, type, x, y, r: T.r, hp: T.hp * this.tough, max: T.hp * this.tough, t: this.rand() * 6, rot: 0, flash: 0, state: 'enter', d: 0, star: 0, shots: 0 };
    this.moths.push(m);
    return m;
  }

  // ---- upgrades ----
  offers() {
    const rng = seeded(`${this.seed}/offers/${this.night}`), pool = Object.keys(UPGRADES).filter(k => k !== 'oil' && (this.owned[k] || 0) < UPGRADES[k].max);
    // One of the three tends to go with what you have.
    const mates = pool.filter(k => !this.owned[k] && Object.values(PAIRS).some(p => p.of.includes(k) && this.owned[p.of.find(o => o !== k)]));
    const out = [];
    if (mates.length && rng() < .6) out.push(mates[Math.floor(rng() * mates.length)]);
    while (out.length < 3 && pool.length > out.length) { const k = pool[Math.floor(rng() * pool.length)]; if (!out.includes(k)) out.push(k); }
    if (this.flames <= this.stats.flames - 2 || !out.length) out[Math.max(0, out.length - 1)] = 'oil';
    return out;
  }
  pick(key) {
    this.owned[key] = (this.owned[key] || 0) + 1;
    const before = this.stats;
    this.stats = this.computeStats();
    if (key === 'oil') { delete this.owned.oil; this.flames = Math.min(this.stats.flames, this.flames + 2); }
    if (key === 'tall') this.flames += this.stats.flames - before.flames;
    if (key === 'spare') this.addStar();
    return Object.keys(PAIRS).filter(k => PAIRS[k].of.includes(key) && PAIRS[k].of.every(o => this.owned[o]) && this.owned[key] === 1);
  }
  goOn() { this.night++; this.bossDone = false; this.startNight(); }

  // ---- the lantern ----
  steer(x) { this.ship.tx = clamp(x, 18, this.w - 18); }
  swap() { if (this.state === 'play') { this.tight = !this.tight; this.emit('swap', { tight: this.tight, n: this.stars.length }); } }
  starSpot(i) {
    const side = i % 2 ? 1 : -1, k = Math.floor(i / 2);
    return this.tight ? { x: this.ship.x + side * 10, y: this.ship.y - 36 - k * 19 } : { x: this.ship.x + side * (34 + k * 29), y: this.ship.y - 2 + k * 9 };
  }
  addStar(x = this.ship.x, y = this.ship.y) { this.stars.push({ x, y, cool: this.rand() * .4, safe: .6, id: this.nextId++ }); }
  get speed() { return this.ship.snare > 0 ? 240 : 620; }

  update(dt) {
    if (this.state !== 'play') return;
    if (this.stop > 0) { this.stop -= dt; return; }
    this.t += dt;
    const { ship: s, stats: st } = this;
    const go = clamp(s.tx - s.x, -this.speed * dt, this.speed * dt);
    s.x += go; s.lean += (clamp(go / dt / 400, -1, 1) - s.lean) * Math.min(1, dt * 10);
    s.hurt = Math.max(0, s.hurt - dt); s.snare = Math.max(0, s.snare - dt);
    this.stars.forEach((o, i) => { const p = this.starSpot(i), k = 1 - Math.exp(-dt * 16); o.x += (p.x - o.x) * k; o.y += (p.y - o.y) * k; o.safe -= dt; });

    if (this.phase !== 'intro' && this.phase !== 'clear') this.shoot(dt);
    this.flow(dt);
    this.direct(dt);
    for (const m of this.moths) this.moveMoth(m, dt);
    this.moths = this.moths.filter(m => !m.gone);
    if (this.boss) this.moveBoss(dt);
    this.moveBolts(dt);
    this.moveDust(dt);
    this.moveFalling(dt);
    for (const k of this.silk) k.t -= dt;
    this.silk = this.silk.filter(k => k.t > 0);
    if (this.silk.some(k => k.y >= s.y - 1 && Math.abs(k.x - s.x) < 34)) s.snare = Math.max(s.snare, .15);
  }
  flow(dt) {
    this.waveT += dt;
    if (this.phase === 'intro' && (this.wait -= dt) <= 0) this.nextWave();
    else if (this.phase === 'wave') {
      const w = this.waves[this.wave], next = this.waves[this.wave + 1]; // a parade or a boss waits for an empty sky
      if (w.parade && !this.moths.length) { this.paradeDone(); this.nextWave(); }
      else if (!w.parade && (!this.moths.length || (next && !next.parade && this.moths.length <= 2 && this.waveT > 10 && !this.moths.some(m => m.state === 'enter')))) this.nextWave();
    } else if (this.phase === 'clear' && !this.falling.length && (this.wait -= dt) <= 0) {
      this.dust = []; this.silk = [];
      const bonus = this.night * 200 * this.mult;
      this.score += bonus;
      this.state = this.night === NIGHTS ? 'won' : 'choice';
      this.emit(this.state, { bonus });
    }
  }
  paradeDone() {
    const perfect = this.paradeGot === this.paradeAll;
    if (perfect) { this.points(2000, this.w / 2, this.h * .35); this.falling.push({ x: this.w / 2, y: this.h * .3, t: 0, vy: 60 }); }
    this.emit('parade', { got: this.paradeGot, of: this.paradeAll, perfect });
  }

  shoot(dt) {
    const { ship: s, stats: st } = this;
    if ((s.cool -= dt) <= 0) {
      s.cool += st.every; s.shots++;
      if (st.lighthouse && s.shots % 8 === 0) { this.bolts.push({ x: s.x, y: s.y - 20, vx: 0, vy: -760, dmg: st.dmg * 4, pierce: 99, hop: 0, r: 15, beam: true, hit: [] }); this.emit('beam'); }
      else for (let i = 0; i < st.bolts; i++) this.bolts.push({ x: s.x + (i - (st.bolts - 1) / 2) * 13, y: s.y - 20, vx: 0, vy: -640, dmg: st.dmg * (st.bolts > 1 ? .8 : 1), pierce: st.pierce, hop: st.hop, r: 4, hit: [] });
      this.emit('shot');
    }
    for (const o of this.stars) if ((o.cool -= dt) <= 0) { o.cool += st.starEvery; this.bolts.push({ x: o.x, y: o.y - 8, vx: 0, vy: -560, dmg: st.dmg * .45, pierce: 0, hop: 0, r: 3, star: true, seek: st.seek, hit: [] }); }
  }

  // ---- who dives, who shoots ----
  direct(dt) {
    if (this.phase !== 'wave' && this.phase !== 'boss') return;
    const w = this.waves[this.wave];
    if (w?.parade) return;
    const n = Math.min(this.night, 14), rate = this.diff.rate;
    const seated = this.moths.filter(m => m.state === 'seated'), busy = this.moths.filter(m => m.state === 'dive' || m.state === 'aim').length;
    const few = this.moths.length <= 4, late = this.waveT > 38; // the last ones, or a slow player: everyone comes down
    if ((this.diveIn -= dt) <= 0) {
      this.diveIn = (few || late ? 1 : 2.9 - n * .1) / rate * (.7 + this.rand() * .6);
      const room = Math.round((1.3 + n * .3) * rate) + (late ? 3 : 0) - busy;
      const many = Math.min(room, seated.length, this.rand() < .25 + n * .03 ? 2 : 1);
      for (let i = 0; i < many; i++) {
        const pool = seated.filter(m => m.state === 'seated');
        // Snatchers are keen when there's something to snatch.
        const keen = this.stars.length ? pool.filter(m => m.type === 'snatcher') : [];
        const from = keen.length && this.rand() < .4 ? keen : pool;
        this.dive(from[Math.floor(this.rand() * from.length)]);
      }
    }
    if ((this.fireIn -= dt) <= 0) {
      this.fireIn = (1.75 - n * .07) / rate * (.6 + this.rand() * .8);
      const up = this.moths.filter(m => m.y > 20 && m.y < this.air - 150 && (m.state === 'seated' || (m.state === 'enter' && this.night > 3)) && m.type !== 'needle' && !(m.type === 'eclipse' && m.closed));
      if (up.length && this.dust.length < 26) this.puffAt(up[Math.floor(this.rand() * up.length)]);
    }
  }
  puffAt(m) {
    if (m.type === 'puff') for (const a of [-.28, 0, .28]) this.throwDust(m.x, m.y + 10, Math.PI / 2 + a, 150);
    else this.throwDust(m.x, m.y + 10, clamp(this.aimAt(m), Math.PI / 2 - .5, Math.PI / 2 + .5), 170 + this.night * 5);
  }
  aimAt(o) { return Math.atan2(this.ship.y - o.y, this.ship.x - o.x); }
  throwDust(x, y, a, v, kind = '') { v *= this.diff.shot * this.stats.dust * this.pace; this.dust.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: kind === 'big' ? 9 : 5.5, kind }); this.emit('dust'); }

  dive(m) {
    if (!m) return;
    m.state = 'dive'; m.shots = 0; m.dt = 0; m.path = null; m.d = 0; m.closed = false;
    const px = this.ship.x, side = m.x < px ? 1 : -1, { h, w } = this, py = this.ship.y;
    if (m.type === 'needle') { m.state = 'aim'; m.wait = .6; this.emit('aim'); return; }
    if (m.type === 'snatcher' && this.stars.length && !m.star) { m.hunt = true; this.emit('hunt', { x: m.x, y: m.y }); return; }
    if (m.type === 'weaver') { const far = side > 0 ? w + 40 : -40; m.path = trace([[m.x, m.y], [m.x - side * 40, m.y + 50], [clamp(px - side * 90, 20, w - 20), this.air * .58], [px + side * 30, this.air * .62], [far, this.air * .45]]); return; }
    const out = -side * 46;
    m.path = m.type === 'puff'
      ? trace([[m.x, m.y], [m.x + out * .5, m.y + 30], [px + 50, this.air * .5], [px - 50, this.air * .75], [px + 30, h + 50]])
      : trace([[m.x, m.y], [m.x + out * .6, m.y - 22], [m.x + out * 1.3, m.y + 26], [clamp((m.x + out + px) / 2, 20, w - 20), this.air * .6], [px, py - 60], [px + side * 46, py + 24], [px + side * 70, h + 50]]);
    this.emit('dive', { x: m.x, y: m.y });
  }
  moveMoth(m, dt) {
    m.t += dt; m.flash = Math.max(0, m.flash - dt);
    const ox = m.x, oy = m.y, v = (1 + Math.min(this.night, 12) * .03) * this.pace;
    const sway = Math.sin(this.t * .9) * (this.wide ? 26 : 12), breathe = 1 + Math.sin(this.t * 1.3) * .035;
    const seat = m.seat && { x: this.w / 2 + (m.seat.x - this.w / 2) * breathe + sway, y: m.seat.y + Math.sin(this.t * 1.3 + m.seat.i) * 3 };
    if (m.type === 'eclipse') m.closed = m.state === 'seated' && m.t % 4.2 < 2.2;

    if (m.state === 'enter' || m.state === 'parade') {
      m.d += 250 * v * dt;
      const p = along(m.path, m.d);
      if (m.d > 0) { m.x = p.x; m.y = p.y; }
      if (m.d >= m.path[m.path.length - 1].d) { if (m.state === 'parade') m.gone = true; else m.state = 'home'; }
    } else if (m.state === 'home') {
      const k = Math.hypot(seat.x - m.x, seat.y - m.y), step = 260 * v * dt;
      if (k <= step + 2) { m.state = 'seated'; if (m.star === 99) m.star = 15; if (m.loose) this.dive(m); }
      else { m.x += (seat.x - m.x) / k * step; m.y += (seat.y - m.y) / k * step; }
    } else if (m.state === 'seated') {
      m.x = seat.x; m.y = seat.y;
    } else if (m.state === 'aim') {
      m.x += Math.sin(m.t * 60) * 1.2;
      if ((m.wait -= dt) <= 0) { const a = this.aimAt(m); m.state = 'dive'; m.vx = Math.cos(a) * 430 * v; m.vy = Math.sin(a) * 430 * v; this.emit('dive', { x: m.x, y: m.y }); }
    } else if (m.state === 'flee') {
      m.y -= 120 * dt; m.x += Math.sin(m.t * 5) * 40 * dt;
      if (m.y < -40) { m.gone = true; this.emit('lost', { x: m.x, y: 30 }); }
    } else if (m.state === 'dive') {
      m.dt += dt;
      if (m.vx !== undefined) { m.x += m.vx * dt; m.y += m.vy * dt; }
      else if (m.hunt) {
        const target = this.stars.reduce((a, o) => !a || Math.hypot(o.x - m.x, o.y - m.y) < Math.hypot(a.x - m.x, a.y - m.y) ? o : a, null);
        const a = target && m.y < target.y ? Math.atan2(target.y - m.y, target.x - m.x) : Math.PI / 2;
        m.x += (Math.cos(a) * 175 * v + Math.sin(m.t * 5) * 90 * clamp((target ? target.y - m.y : 0) / 250, 0, 1)) * dt; m.y += Math.max(.35, Math.sin(a)) * 175 * v * dt;
      } else {
        m.d += (m.type === 'puff' ? 125 : m.type === 'weaver' ? 200 : 235) * v * dt;
        const p = along(m.path, m.d), end = m.path[m.path.length - 1].d;
        m.x = p.x; m.y = p.y;
        if (m.type === 'weaver' && m.d / end > .3 + m.shots * .2 && m.shots < 3) { m.shots++; this.dust.push({ x: m.x, y: m.y, vx: 0, vy: 130, r: 8, kind: 'silk' }); }
        else if (m.type !== 'weaver' && m.d / end > .22 + m.shots * .2 && m.shots < (this.night > 4 ? 2 : 1) && m.y < this.air - 130) { m.shots++; this.puffAt(m); }
        if (m.d >= end) m.y = this.h + 60;
      }
      if (m.y > this.h + 40 || m.x < -45 || m.x > this.w + 45) { // round to the top again
        m.hunt = false; m.vx = undefined;
        if (m.seat) { m.state = 'home'; m.x = clamp(m.seat.x + (this.rand() - .5) * 120, 20, this.w - 20); m.y = -30; } else m.gone = true;
      }
    }
    // A moth holding a star only waits so long before it makes off with it.
    if (m.star && m.star !== 99 && m.state !== 'flee' && (m.star -= dt) <= 0) { m.state = 'flee'; m.star = 1e6; this.emit('flee', { x: m.x, y: m.y }); }
    const want = m.state === 'seated' || m.state === 'home' || m.state === 'flee' ? 0 : Math.atan2(m.y - oy, m.x - ox) - Math.PI / 2;
    let turn = (want - m.rot) % TAU; if (turn > Math.PI) turn -= TAU; if (turn < -Math.PI) turn += TAU;
    m.rot += turn * Math.min(1, dt * 9);
    this.touch(m);
  }
  touch(m) { // moths bumping into the lantern or its stars
    if (m.gone || m.y < this.ship.y - 110) return;
    for (const o of this.stars) if (Math.hypot(o.x - m.x, o.y - m.y) < m.r + 9) {
      if (this.stats.burn) { this.hurt(m, 99 * this.tough, true); return; }
      if (o.safe > 0) continue;
      if (m.type === 'snatcher' && !m.star) { this.dropStar(o); m.star = 13; m.hunt = false; m.state = 'home'; this.emit('snatched', { x: o.x, y: o.y }); return; }
      this.knock(o); this.hurt(m, 2 * this.tough); return;
    }
    if (Math.hypot(this.ship.x - m.x, this.ship.y - m.y) < m.r + 8 && this.hit(m.type)) this.hurt(m, 2 * this.tough);
  }

  // ---- getting hurt ----
  dropStar(o) { this.stars = this.stars.filter(s => s !== o); }
  knock(o) { // a star is knocked loose and floats up to the moths, who take it
    this.dropStar(o);
    for (const s of this.stars) s.safe = Math.max(s.safe, .7);
    this.falling.push({ x: o.x, y: o.y, t: 0, vy: -230, up: true });
    this.stop = .05;
    this.emit('knock', { x: o.x, y: o.y });
    if (this.stats.nova) this.blast(o.x, o.y, 130, 3 * this.stats.dmg * this.tough);
  }
  hit(by = 'bump') { // true if it landed
    const s = this.ship;
    if (s.hurt > 0 || this.safe || this.state !== 'play') return false;
    if (s.glass > 0) {
      s.glass--; s.hurt = 1;
      this.emit('glass', { x: s.x, y: s.y });
      if (this.stats.flashbang) this.flare(); else this.sweep(s.x, s.y, 120);
      return true;
    }
    this.flames--; s.hurt = 1.9; this.stop = .1;
    this.sweep(s.x, s.y, 120);
    this.hitBy = by; this.emit('hit', { x: s.x, y: s.y, flames: this.flames, by });
    if (this.flames <= 0) { this.state = 'over'; this.emit('over'); }
    return true;
  }
  sweep(x, y, r) { this.dust = this.dust.filter(d => Math.hypot(d.x - x, d.y - y) > r); this.emit('ring', { x, y, r }); }
  flare() { this.dust = []; this.emit('flare'); for (const m of [...this.moths]) if (m.y > -20) this.hurt(m, 2.2 * this.tough, true); if (this.boss) this.hurtBoss(8 * this.stats.dmg); }
  blast(x, y, r, dmg) {
    this.emit('blast', { x, y, r });
    for (const m of [...this.moths]) if (!m.gone && Math.hypot(m.x - x, m.y - y) < r + m.r) this.hurt(m, dmg, true);
  }
  points(n, x, y) { n = Math.round(n * this.mult); this.score += n; this.emit('points', { n, x, y }); }

  hurt(m, dmg, hot) {
    if (m.gone) return;
    if (m.closed && !hot) { this.emit('tink', { x: m.x, y: m.y }); return; }
    m.hp -= dmg; m.flash = .1;
    if (m.hp > 0) return this.emit('sting', { x: m.x, y: m.y });
    m.gone = true; this.kills++;
    if (m.state === 'parade') this.paradeGot++;
    const diving = m.state === 'dive' || m.state === 'aim';
    this.points(MOTHS[m.type].pts * (diving ? 2 : 1), m.x, m.y);
    this.emit('kill', { x: m.x, y: m.y, kind: m.type, diving });
    if (m.star) { this.falling.push({ x: m.x, y: m.y, t: 0, vy: 40 }); this.emit('freed', { x: m.x, y: m.y }); }
    if (this.stats.cinder) this.blast(m.x, m.y, this.stats.cinderR, this.stats.cinder * this.stats.dmg);
    if (this.stats.flare && ++this.ship.flare >= this.stats.flare) { this.ship.flare = 0; this.flare(); }
  }

  // ---- things in the air ----
  moveBolts(dt) {
    for (const b of this.bolts) {
      if (b.seek) {
        const t = this.targets().filter(o => o.y < b.y).reduce((a, o) => { const d = Math.hypot(o.x - b.x, o.y - b.y); return d < 190 && (!a || d < a.d) ? { o, d } : a; }, null);
        if (t) b.vx += clamp((t.o.x - b.x) * 9 - b.vx, -900 * dt, 900 * dt);
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > this.w + 20) { b.dead = true; continue; }
      for (const m of this.moths) {
        if (m.gone || b.hit.includes(m.id) || Math.hypot(m.x - b.x, m.y - b.y) > m.r + b.r + 2) continue;
        b.hit.push(m.id);
        this.hurt(m, b.dmg);
        if (b.hop > 0 && !m.closed) { // on to another moth nearby
          const next = this.moths.filter(o => !o.gone && !b.hit.includes(o.id) && Math.hypot(o.x - m.x, o.y - m.y) < 130).sort((a, c) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(c.x - m.x, c.y - m.y))[0];
          if (next) { const a = Math.atan2(next.y - b.y, next.x - b.x); b.vx = Math.cos(a) * 560; b.vy = Math.sin(a) * 560; b.hop--; b.dmg *= .75; break; }
        }
        if (b.pierce-- <= 0) b.dead = true;
        break;
      }
      if (!b.dead && this.boss) this.boltOnBoss(b);
      if (b.y > this.h + 20) b.dead = true;
    }
    this.bolts = this.bolts.filter(b => !b.dead);
  }
  targets() { return [...this.moths.filter(m => !m.gone && !m.closed), ...(this.boss?.parts.filter(p => p.hp > 0 && !p.shut) || [])]; }
  moveDust(dt) {
    const s = this.ship;
    for (const d of this.dust) {
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.y > this.h + 20 || d.y < -40 || d.x < -30 || d.x > this.w + 30) { d.dead = true; continue; }
      if (d.kind === 'silk') {
        if (d.y >= s.y + 8) { d.dead = true; this.silk.push({ x: d.x, y: s.y + 12, t: 4.5 }); this.emit('silk', { x: d.x, y: d.y }); }
        else if (Math.hypot(d.x - s.x, d.y - s.y) < 22) { d.dead = true; s.snare = 1.3; this.emit('silk', { x: d.x, y: d.y }); }
        continue;
      }
      const star = this.stars.find(o => o.safe <= 0 && Math.hypot(o.x - d.x, o.y - d.y) < d.r + 5);
      if (star) { d.dead = true; if (!this.safe) this.knock(star); continue; }
      if (Math.hypot(d.x - s.x, d.y - s.y) < d.r + 6 && this.hit('dust')) d.dead = true;
    }
    this.dust = this.dust.filter(d => !d.dead);
    for (const b of this.beams) { b.t += dt; if (b.t > b.warn && b.t < b.warn + b.on) { if (Math.abs(s.x - b.x) < b.w / 2 + 7) this.hit('beam'); for (const o of this.stars) if (o.safe <= 0 && !this.safe && Math.abs(o.x - b.x) < b.w / 2 + 4) { this.knock(o); break; } } }
    this.beams = this.beams.filter(b => b.t < b.warn + b.on);
  }
  moveFalling(dt) { // loose stars
    const s = this.ship;
    for (const f of this.falling) {
      f.t += dt;
      if (f.up) {
        const near = this.moths.filter(m => !m.gone && !m.star && (m.state === 'seated' || m.state === 'home')).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];
        if (!near || this.boss) { if (f.y < this.air * .4) { f.up = false; f.vy = 0; } }
        else f.x += clamp(near.x - f.x, -160 * dt, 160 * dt);
        f.y += f.vy * dt;
        if (near && f.y <= near.y + 8) { f.dead = true; if (Math.abs(near.x - f.x) < 60) { near.star = 14; this.emit('snatched', { x: f.x, y: f.y }); } else Object.assign(f, { dead: false, up: false, vy: 0 }); }
        continue;
      }
      f.vy += (82 - f.vy) * Math.min(1, dt * 1.5);
      f.y += f.vy * dt; f.x = clamp(f.x + Math.sin(f.t * 2.2) * 26 * dt, 16, this.w - 16);
      if (this.stats.arms) f.x += clamp(s.x - f.x, -130 * dt, 130 * dt);
      if (Math.hypot(f.x - s.x, f.y - s.y) < 34 || this.stars.some(o => Math.hypot(f.x - o.x, f.y - o.y) < 22)) { f.dead = true; this.catchStar(f); }
      else if (f.y > this.h + 20) { f.dead = true; this.emit('lost', { x: f.x, y: this.h - 30 }); }
    }
    this.falling = this.falling.filter(f => !f.dead);
  }
  catchStar(f) {
    this.rescued++;
    const full = this.stars.length >= this.stats.maxStars;
    if (full) this.points(400, f.x, f.y - 20); else { this.addStar(f.x, f.y); this.points(100, f.x, f.y - 20); }
    this.emit('caught', { x: f.x, y: f.y, n: this.stars.length, full });
    if (this.stats.ring) { this.sweep(f.x, f.y, 150); if (this.stats.reunion) this.blast(f.x, f.y, 150, 3 * this.stats.dmg * this.tough); }
  }

  // ---- bosses ----
  spawnBoss() {
    const key = this.bossKey(), B = BOSSES[key], loop = Math.floor((this.night - 1) / 9);
    const hp = B.hp * this.diff.hp * (1 + .5 * (this.night / 3 - 1)) * (1 + loop * .6);
    const b = this.boss = { key, name: B.name, x: this.w / 2, y: -120, t: 0, phase: 0, arrive: 2.2, parts: [], rest: 1, rot: 0, hurt: 0, flash: 0, charge: null, last: '' };
    const part = (kind, share, r, o = {}) => b.parts.push({ id: this.nextId++, kind, hp: hp * share, max: hp * share, r, x: b.x, y: b.y, flash: 0, ...o });
    if (key === 'lampeater') part('body', 1, 42);
    if (key === 'hundredfoot') { part('head', .2, 22, { shut: true }); for (let i = 0; i < 10; i++) part('seg', .08, 17); b.trail = []; b.head = { x: this.w * .5, y: -60, a: Math.PI / 2 }; b.s = 0; }
    if (key === 'mooneater') { part('eye', .28, 27, { side: -1 }); part('eye', .28, 27, { side: 1 }); part('body', .44, 30, { shut: true }); }
    b.max = b.parts.reduce((n, p) => n + p.hp, 0);
    this.emit('boss', { key, name: B.name, line: B.line });
  }
  get bossLeft() { return this.boss ? Math.max(0, this.boss.parts.reduce((n, p) => n + Math.max(0, p.hp), 0) / this.boss.max) : 0; }
  boltOnBoss(b) {
    const B = this.boss;
    for (const p of B.parts) {
      if (p.hp <= 0 || b.hit.includes(p.id) || Math.hypot(p.x - b.x, p.y - b.y) > p.r + b.r) continue;
      b.hit.push(p.id);
      if (b.pierce-- <= 0 || p.shut) b.dead = true;
      if (B.arrive > 0 || p.shut) { this.emit('tink', { x: b.x, y: b.y }); return; }
      this.hurtPart(p, b.dmg); return;
    }
  }
  hurtBoss(dmg) { const p = this.boss.arrive <= 0 && this.boss.parts.find(p => p.hp > 0 && !p.shut); if (p) this.hurtPart(p, dmg); }
  hurtPart(p, dmg) {
    const B = this.boss;
    p.hp -= dmg; p.flash = .08;
    this.emit('sting', { x: p.x, y: p.y, boss: true });
    if (p.hp <= 0) {
      this.points(p.kind === 'seg' ? 150 : 600, p.x, p.y);
      this.emit('part', { x: p.x, y: p.y, kind: p.kind });
      if (B.parts.every(q => q.hp <= 0)) return this.bossDown();
      if (B.parts.every(q => q.hp <= 0 || q.shut)) for (const q of B.parts) q.shut = false;
    }
    const left = this.bossLeft, phase = left < .34 ? 2 : left < .67 ? 1 : 0;
    if (phase > B.phase) {
      B.phase = phase; B.act = null; B.rest = 1.3; B.hurt = .8; this.stop = .09; this.dust = []; this.beams = [];
      this.falling.push({ x: clamp(B.x, 40, this.w - 40), y: Math.max(60, B.y), t: 0, vy: 30 });
      this.emit('phase', { phase, x: B.x, y: B.y });
    }
  }
  bossDown() {
    const B = this.boss;
    this.boss = null; this.bossDone = true; this.dust = []; this.beams = []; this.stop = .12;
    for (const m of [...this.moths]) this.hurt(m, 1e6, true);
    this.points(1000 * Math.min(3, this.night / 3), B.x, B.y);
    this.flames = Math.min(this.stats.flames, this.flames + 1);
    this.emit('bossdown', { x: B.x, y: B.y, key: B.key });
    this.phase = 'clear'; this.wait = 2.2;
  }
  moveBoss(dt) {
    const B = this.boss, top = this.wide ? 112 : 190;
    B.t += dt; B.hurt = Math.max(0, B.hurt - dt);
    for (const p of B.parts) p.flash = Math.max(0, p.flash - dt);
    if (B.arrive > 0) { B.arrive -= dt; B.y += (top - B.y) * Math.min(1, dt * 2.2); }
    if (B.key === 'hundredfoot') this.crawl(B, dt);
    else {
      if (!B.charge && B.arrive <= 0) {
        const amp = this.w * (B.key === 'mooneater' ? .1 : .3);
        B.x += (this.w / 2 + Math.sin(B.t * (.5 + B.phase * .12)) * amp - B.x) * Math.min(1, dt * 2); B.y += (top + Math.sin(B.t * 1.1) * 14 - B.y) * Math.min(1, dt * 2);
      }
      if (B.charge) this.charging(B, dt);
      const ex = this.wide ? 118 : 96;
      for (const p of B.parts) { p.x = B.x + (p.side || 0) * ex; p.y = B.y + (p.side ? -12 + Math.sin(B.t * 2) * 5 : 0); }
    }
    if (Math.hypot(this.ship.x - B.x, this.ship.y - B.y) < 50) this.hit('boss');
    if (B.arrive > 0 || B.charge) return;
    // Attacks are generators: each yield is how long to wait.
    if (B.act) { if ((B.wait -= dt) <= 0) { const step = B.act.next(); if (step.done) { B.act = null; B.rest = (1.25 - B.phase * .25) / this.diff.rate; } else B.wait = step.value; } }
    else if ((B.rest -= dt) <= 0) {
      const list = BOOK[B.key][B.phase], pick = list.filter(a => a !== B.last);
      B.last = pick[Math.floor(this.rand() * pick.length)];
      B.act = ATTACKS[B.last](this, B); B.wait = 0;
    }
  }
  charging(B, dt) {
    const c = B.charge; c.t += dt;
    if (c.t < .8) { B.x += Math.sin(c.t * 70) * 2.5; c.x = this.ship.x; return; }
    if (c.t < 1.6) { B.y += 620 * dt; B.x += clamp(c.x - B.x, -150 * dt, 150 * dt); if (B.y > this.ship.y - 4) { B.y = this.ship.y - 4; c.t = 1.6; this.emit('thud', { x: B.x, y: B.y }); } return; }
    if ((B.y -= 260 * dt) <= (this.wide ? 112 : 190)) B.charge = null;
  }
  crawl(B, dt) { // the head wanders and the body follows its trail
    const alive = B.parts.filter(p => p.hp > 0 && p.kind === 'seg'), v = (105 + (10 - alive.length) * 7) * (this.wide ? 1.15 : 1), H = B.head;
    B.s += dt;
    const gx = this.w / 2 + Math.sin(B.s * .93) * this.w * .42, gy = (this.wide ? 60 : 100) + (1 - Math.cos(B.s * .41)) * this.air * (.2 + B.phase * .03);
    let turn = (Math.atan2(gy - H.y, gx - H.x) - H.a) % TAU; if (turn > Math.PI) turn -= TAU; if (turn < -Math.PI) turn += TAU;
    H.a += clamp(turn, -2.6 * dt, 2.6 * dt);
    H.x += Math.cos(H.a) * v * dt; H.y += Math.sin(H.a) * v * dt;
    B.trail.unshift({ x: H.x, y: H.y });
    const gap = Math.max(1, Math.round(25 / (v * dt)));
    if (B.trail.length > 900) B.trail.length = 900;
    Object.assign(B.parts[0], H, { a: H.a }); B.x = H.x; B.y = H.y;
    alive.forEach((p, i) => { const q = B.trail[Math.min(B.trail.length - 1, (i + 1) * gap)], k = p.set ? Math.min(1, dt * 10) : 1; p.set = true; p.x += (q.x - p.x) * k; p.y += (q.y - p.y) * k; });
  }
  fromBoss() { const B = this.boss; return B.parts.filter(p => p.hp > 0 && p.y > 0); }
}

// What each boss knows, by phase.
const BOOK = {
  lampeater: [['fan', 'charge', 'rain'], ['ring', 'charge', 'summon', 'fan'], ['ring', 'spiral', 'charge', 'rain']],
  hundredfoot: [['spit', 'shed'], ['spit', 'shed', 'summon'], ['spit', 'ring', 'shed']],
  mooneater: [['eyes', 'beams', 'fan'], ['eyes', 'beams', 'summon', 'rain'], ['beams', 'spiral', 'ring', 'charge', 'rain']],
};
const ATTACKS = {
  *fan(g, b) { for (let k = 0; k < 2 + b.phase; k++) { const a = g.aimAt(b); for (const o of [-.5, -.25, 0, .25, .5]) g.throwDust(b.x, b.y + 30, a + o, 185); yield .65; } },
  *ring(g, b) { for (let k = 0; k < 2; k++) { for (let i = 0; i < 16; i++) g.throwDust(b.x, b.y, (i + k * .5) / 16 * TAU, 140); yield .9; } },
  *spiral(g, b) { const s = g.rand() < .5 ? 1 : -1; for (let i = 0; i < 34; i++) { g.throwDust(b.x, b.y + 10, Math.PI / 2 + Math.sin(i * .21) * 1.25 * s, 165); yield .085; } },
  *rain(g) { // a curtain with a gap that walks
    let gap = g.ship.x / g.w;
    for (let k = 0; k < 4; k++) {
      gap = clamp(gap + (g.rand() - .5) * .5, .14, .86);
      const step = 36; for (let x = 18; x < g.w; x += step) if (Math.abs(x - gap * g.w) > 46) g.throwDust(x, -12, Math.PI / 2, 150, '');
      yield 1.15;
    }
  },
  *charge(g, b) { b.charge = { t: 0, x: g.ship.x }; g.emit('aim'); yield .5; },
  *summon(g, b) {
    const kinds = ['dusty', 'dusty', 'needle', g.stars.length ? 'snatcher' : 'dusty', 'dusty', 'needle'];
    if (g.moths.length < 6) kinds.forEach((type, i) => {
      const m = g.addMoth(type, b.x, b.y), side = i % 2 ? 1 : -1;
      m.seat = { i, n: 6, shape: 'summon', x: g.w / 2 + side * (g.w * .2 + Math.floor(i / 2) * 32), y: g.air * .42 };
      m.state = 'home';
    });
    g.emit('summon'); yield 1.2;
  },
  *spit(g, b) { for (let k = 0; k < 3 + b.phase; k++) { const a = g.aimAt(b); g.throwDust(b.x, b.y, a, 205); g.throwDust(b.x, b.y, a + .3, 190); g.throwDust(b.x, b.y, a - .3, 190); yield .55; } },
  *shed(g, b) { for (const p of b.parts) if (p.hp > 0 && p.kind === 'seg' && p.y > 0) { g.throwDust(p.x, p.y, Math.PI / 2, 130); yield .16; } },
  *eyes(g, b) { for (let k = 0; k < 5; k++) for (const p of b.parts) if (p.hp > 0 && p.kind === 'eye') { g.throwDust(p.x, p.y, g.aimAt(p), 200); yield .28; } },
  *beams(g, b) { // moonbeams: pale columns warn first, and there's always room between them
    for (let k = 0; k < 2 + (b.phase > 1); k++) {
      const w = 54, lanes = Math.floor(g.w / 84), at = Math.round((g.ship.x / g.w) * (lanes - 1)), off = at % 2;
      for (let i = off; i < lanes; i += 2) g.beams.push({ x: (i + .5) * g.w / lanes, w, t: 0, warn: .95, on: .55 });
      g.emit('warn'); yield 1.75;
    }
  },
};

// A night's waves, from the seed alone so a daily run is the same for everyone.
function nightWaves(seed, night) {
  const rng = seeded(`${seed}/night/${night}`), pick = a => a[Math.floor(rng() * a.length)], n = (night - 1) % 9 + 1, late = night > 9;
  const shapes = ['block', 'vee', 'arch', 'wings', 'steps', 'wave'];
  const wave = (mix, caged) => {
    const types = Object.entries(mix).flatMap(([t, k]) => Array(Math.max(0, Math.round(k))).fill(t));
    const groups = [], size = 6, first = Math.floor(rng() * ENTRIES.length), flip = rng() < .5;
    for (let i = 0; i < types.length; i += size) groups.push({ types: types.slice(i, i + size), path: (first + Math.floor(groups.length / 2)) % ENTRIES.length, flip: !!(groups.length % 2) !== flip, delay: Math.floor(groups.length / 2) * 1.5 + .1, caged: -1 });
    if (caged) { const g = pick(groups); g.caged = Math.floor(rng() * g.types.length); }
    return { shape: pick(shapes), groups };
  };
  const parade = () => { const path = Math.floor(rng() * PARADES.length); return { parade: true, groups: [0, 1, 2, 3].map(i => ({ types: Array(6).fill(pick(['dusty', 'needle', 'puff'].slice(0, 2))), path, flip: !!(i % 2), delay: i * 1.9 + .2, caged: -1 })) }; };
  if (night === 1) return [wave({ dusty: 10 }, true), wave({ dusty: 10, needle: 3 }), wave({ dusty: 11, needle: 4 }, true)];
  if (night === 2) return [wave({ dusty: 10, puff: 3 }), wave({ dusty: 10, snatcher: 3 }, true), wave({ dusty: 9, needle: 4, puff: 2, snatcher: 1 }, rng() < .5), ...(rng() < .5 ? [parade()] : [])];
  const some = (a, b) => a + rng() * (b - a), kinds = ['needle', 'puff', 'snatcher', ...(n > 4 || late ? ['weaver'] : []), ...(n > 5 || late ? ['eclipse'] : [])];
  const mixed = size => {
    const mix = { dusty: size }, two = [...kinds].sort(() => rng() - .5).slice(0, 3);
    for (const k of two) { const c = Math.round(k === 'needle' ? some(3, 6) : k === 'snatcher' ? some(1, 3) : some(2, 4)); mix[k] = c; mix.dusty -= c; }
    mix.dusty = Math.max(3, mix.dusty);
    return mix;
  };
  const size = Math.min(26, 13 + n * 1.2 + (late ? 4 : 0)), cage = Math.floor(rng() * 2);
  if (n % 3 === 0) return [wave(mixed(size - 2), true)];
  const waves = [0, 1, 2].map(i => wave(mixed(size - 2 + i * 2), i === cage || (i === 2 && rng() < .4)));
  if (night === 4) waves[0] = wave({ dusty: 11, weaver: 3, needle: 2 }, cage === 0);
  if (night === 5) waves[0] = wave({ dusty: 10, eclipse: 4, needle: 2 }, cage === 0);
  if (night === (rng() < .5 ? 4 : 5) || n === 7 || (late && rng() < .3)) waves.push(parade());
  return waves;
}
