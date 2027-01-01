// All the drawing. Everything is drawn in code, once, into small canvases (sprite()), then stamped every frame.
const canvas = document.getElementById('c'), ctx = canvas.getContext('2d');
const INK = '#120c33', GOLD = '#f7dc9a';
const view = { w: 1, h: 1, W: 420, H: 800, s: 1, x: 0, y: 0, dpr: 1, shake: 0, t: 0 };
let sprites = {}, sky = null, skyAct = -1, twinkles = [], fx = [], flash = 0;

// The field: tall on an upright phone, wide on everything else. The sky always fills the whole window.
function layout(game) {
  const dpr = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight, a = w / h;
  let W, H;
  if (a < .8) { W = 420; H = clamp(420 / a, 620, 930); } else { H = 470; W = Math.min(900, 470 * a); if (W < 600) { W = 600; H = 600 / a; } }
  const s = Math.min(w / W, h / H);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  Object.assign(view, { w, h, W, H, s, dpr, x: (w - W * s) / 2, y: (h - H * s) / 2 });
  sprites = {}; sky = null;
  if (game && (game.w !== W || game.h !== H)) game.resize(W, H);
}

// A picture drawn once at the screen's sharpness. draw(c) uses field units, with 0,0 in the middle.
function sprite(key, size, draw) {
  let s = sprites[key];
  if (!s) {
    const k = view.s * view.dpr, c = document.createElement('canvas');
    c.width = c.height = Math.ceil(size * k);
    const g = c.getContext('2d');
    g.scale(k, k); g.translate(size / 2, size / 2); g.lineJoin = g.lineCap = 'round';
    draw(g);
    s = sprites[key] = { c, size };
  }
  return s;
}
const stamp = (s, x = 0, y = 0) => ctx.drawImage(s.c, x - s.size / 2, y - s.size / 2, s.size, s.size);
function shape(g, d, fill, line = INK, width = 2) { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (line) { g.strokeStyle = line; g.lineWidth = width; g.stroke(p); } return p; }
function disc(g, x, y, r, fill, line, width = 2) { g.beginPath(); g.arc(x, y, r, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = width; g.stroke(); } }
function oval(g, x, y, a, b, fill, line, width = 2, rot = 0) { g.beginPath(); g.ellipse(x, y, a, b, rot, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = width; g.stroke(); } }
const glow = (color, r) => sprite('glow' + color + r, r * 2, g => { const f = g.createRadialGradient(0, 0, 0, 0, 0, r); f.addColorStop(0, color); f.addColorStop(1, 'rgb(0 0 0 / 0)'); g.fillStyle = f; g.fillRect(-r, -r, r * 2, r * 2); });
function shine(color, r, x, y, a = 1) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; stamp(glow(color, r), x, y); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }

// ---- moths: a right wing (mirrored for the left) and a body, head up ----
const WINGS = {
  dusty: { w: 30, fore: 'M1-4C5-17 20-23 27-15C31-8 22 1 2 1Z', hind: 'M2 0C14 0 22 5 19 13C15 20 5 15 1 5Z', a: '#ff9b73', b: '#e8657a', spot: [18, -12, 4.5, '#ffe3b0'], band: '#ffd0a0', body: '#7a3550', fuzz: '#ffc7a0' },
  needle: { w: 30, fore: 'M1-8C10-8 24 2 29 16C18 10 8 6 1 4Z', hind: 'M1 2C8 5 14 11 12 18C6 16 2 11 0 7Z', a: '#45d6b2', b: '#1f9c9a', spot: [17, 4, 2.6, '#f6ff9e'], band: '#c8ffd9', body: '#0f5560', fuzz: '#e9ff8c' },
  puff: { w: 40, fore: 'M2-8C8-26 30-30 37-17C41-4 26 5 3 3Z', hind: 'M3 1C20 1 32 8 28 20C22 29 7 23 2 9Z', a: '#f4ecff', b: '#c5b2f2', spot: [25, -14, 6, '#8a6bd8'], band: '#dccffc', body: '#8d78c9', fuzz: '#fffaff' },
  snatcher: { w: 34, fore: 'M1-5C6-22 18-25 32-25C26-19 30-13 25-9C26-3 12 2 2 1Z', hind: 'M2 0C14 1 23 6 20 11C23 15 17 17 16 22C8 18 3 12 1 6Z', a: '#f25f9c', b: '#9d2f86', spot: [17, -14, 4, '#ffd766'], band: '#ffa9c8', body: '#4b1552', fuzz: '#ff9cc4' },
  weaver: { w: 32, fore: 'M1-5C8-20 24-20 28-10C29-3 16 2 2 1Z', hind: 'M2 0C13 2 18 8 14 15C12 21 18 25 15 31C8 27 5 15 1 6Z', a: '#c9f29a', b: '#79c96a', spot: [18, -10, 4, '#fff'], band: '#efffd6', body: '#3c6b35', fuzz: '#f4ffe2' },
  eclipse: { w: 34, fore: 'M1-6C6-21 22-27 31-17C34-8 22 1 2 2Z', hind: 'M2 1C14 1 24 7 20 15C15 22 5 16 1 6Z', a: '#5a5fe0', b: '#2f2f9c', spot: [19, -13, 6, '#ffe9a8'], band: '#8f9bff', body: '#1b1656', fuzz: '#ffd766' },
};
function wingArt(g, T) {
  for (const [d, fill] of [[T.hind, T.b], [T.fore, T.a]]) {
    const p = shape(g, d, fill, null);
    g.save(); g.clip(p);
    g.strokeStyle = T.band; g.lineWidth = 2.4; g.globalAlpha = .85;
    for (const k of [.72, .9]) { g.save(); g.scale(k, k); g.stroke(new Path2D(d)); g.restore(); g.lineWidth = 1.2; }
    g.globalAlpha = .35; g.strokeStyle = INK; g.lineWidth = .9;
    for (let i = -3; i < 5; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(40, i * 9); g.stroke(); }
    g.restore();
    shape(g, d, null, INK, 2.2);
  }
  const [x, y, r, c] = T.spot; disc(g, x, y, r, INK); disc(g, x, y, r * .72, c); if (T === WINGS.eclipse) disc(g, x + 2, y - 1.5, r * .6, INK); else disc(g, x, y, r * .3, INK);
}
const wingOf = type => sprite('wing' + type, WINGS[type].w * 2 + 10, g => wingArt(g, WINGS[type]));
function bodyArt(g, type, hurt) {
  const T = WINGS[type], k = type === 'puff' ? 1.45 : type === 'needle' ? .85 : 1;
  g.save(); g.scale(k, k);
  g.strokeStyle = T.fuzz; g.lineWidth = 1.7;
  for (const s of [-1, 1]) { // feathered feelers
    g.beginPath(); g.moveTo(s * 2, -11); g.quadraticCurveTo(s * 5, -18, s * 10, -19); g.stroke();
    g.lineWidth = 1; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(s * (4 + i * 1.8), -15 - i * 1.1); g.lineTo(s * (3 + i * 2.2), -19 - i * .8); g.stroke(); } g.lineWidth = 1.7;
  }
  if (type === 'snatcher') { g.strokeStyle = '#ffd766'; g.lineWidth = 2; for (const s of [-1, 1]) for (const a of [0, 1]) { g.beginPath(); g.moveTo(s * 3, -4 + a * 5); g.quadraticCurveTo(s * 11, -12 + a * 3, s * 6, -20 + a * 4); g.stroke(); } }
  oval(g, 0, 3, type === 'needle' ? 4 : 5.5, type === 'needle' ? 14 : 11.5, T.body, INK, 2);
  g.strokeStyle = T.fuzz; g.lineWidth = 1.8; for (const y of [3, 7, 11]) { g.beginPath(); g.moveTo(-3.4, y); g.quadraticCurveTo(0, y + 1.8, 3.4, y); g.stroke(); }
  g.fillStyle = T.fuzz; g.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, r = i % 2 ? 7.2 : 5.4; g.lineTo(Math.cos(a) * r, -4 + Math.sin(a) * r * .8); } g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
  disc(g, 0, -9.500, 5, T.body, INK, 1.6);
  for (const s of [-1, 1]) { disc(g, s * 3.6, -11, 3.3, '#fff', INK, 1.3); disc(g, s * 3.4, -12, 1.7, INK); }
  if (type === 'needle' || type === 'snatcher') { g.strokeStyle = INK; g.lineWidth = 1.8; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 1, -9); g.lineTo(s * 6.5, -7.600); g.stroke(); } } // frown
  g.restore();
}
const bodyOf = type => sprite('body' + type, 70, g => bodyArt(g, type));
const whiteOf = (key, src) => sprite('white' + key, src.size, g => { g.drawImage(src.c, -src.size / 2, -src.size / 2, src.size, src.size); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(-99, -99, 198, 198); });

function drawMoth(m, t) {
  const fast = m.state === 'seated' ? 9 : 16, flap = m.state === 'aim' ? .35 : m.closed ? .3 : .72 + Math.sin(t * fast + m.id) * .28;
  ctx.save(); ctx.translate(m.x, m.y);
  if (m.star) { shine('rgb(255 205 90 / .8)', 34, 0, 0, .7 + Math.sin(t * 5) * .2); }
  ctx.rotate(m.rot + Math.PI);
  const wing = wingOf(m.type), body = bodyOf(m.type), w = m.flash > 0 ? whiteOf('w' + m.type, wing) : wing, b = m.flash > 0 ? whiteOf('b' + m.type, body) : body;
  for (const s of [1, -1]) { ctx.save(); ctx.scale(s * flap, 1); stamp(w); ctx.restore(); }
  stamp(b);
  if (m.closed) { const a = .75 + Math.sin(t * 4) * .15; ctx.globalAlpha = a; stamp(sprite('shut', 56, g => { disc(g, 0, 0, 21, 'rgb(90 95 224 / .45)', '#ffe9a8', 2.5); g.beginPath(); g.arc(0, 0, 15, .7, 2.9); g.strokeStyle = '#ffe9a8'; g.stroke(); })); ctx.globalAlpha = 1; }
  ctx.restore();
  if (m.star) { // the star in its silk bag, and how long it will wait
    const left = m.star > 90 ? 1 : m.star / 15, panic = left < .35 || m.state === 'flee';
    drawStar(m.x, m.y + m.r + 9, .8, t, panic ? 'sad' : 'calm', m.id);
    ctx.strokeStyle = panic ? '#ff6b7d' : '#fff3d1'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(m.x, m.y + m.r + 9, 14, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(left, 0, 1)); ctx.stroke();
  } else if (m.max > 2 && m.hp < m.max && m.hp > 0 && m.r > 13) { ctx.fillStyle = INK; ctx.fillRect(m.x - 14, m.y - m.r - 12, 28, 5); ctx.fillStyle = '#ff8a6b'; ctx.fillRect(m.x - 13, m.y - m.r - 11, 26 * m.hp / m.max, 3); }
}

// ---- stars and the lantern ----
function starArt(g, mood) {
  const p = starPath(0, 1, 10, .56);
  shape(g, p, '#ffd766', INK, 7); shape(g, p, '#ffd766', '#ffd766', 3.6);
  g.fillStyle = '#fff1b8'; g.beginPath(); g.ellipse(-2.5, -4, 2.2, 3.5, .5, 0, TAU); g.fill();
  for (const s of [-1, 1]) disc(g, s * 3, 1, 1.35, INK);
  g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); if (mood === 'sad') g.arc(0, 6, 1.8, Math.PI, TAU); else g.arc(0, 3, 2, .2, Math.PI - .2); g.stroke();
}
function drawStar(x, y, k, t, mood = 'calm', id = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 2.5 + id) * .16); ctx.scale(k, k);
  stamp(sprite('star' + mood, 34, g => starArt(g, mood))); ctx.restore();
}
function lanternBack(g) {
  // little brass oars, the glass and the cage
  for (const s of [-1, 1]) { g.save(); g.scale(s, 1); shape(g, 'M9 4C17-2 25 2 30 11C22 12 15 13 9 10Z', '#e0923c', INK, 2); shape(g, 'M12 6Q20 5 26 9', null, '#ffd98a', 1.5); g.restore(); }
  shape(g, 'M-11-10C-16 0-15 9-10 14H10C15 9 16 0 11-10Z', '#2b2f86', INK, 2.4);
}
function lanternFront(g) {
  shape(g, 'M-8-6C-11 1-11 6-8 11', null, 'rgb(255 255 255 / .55)', 2);
  shape(g, 'M-11-10C-16 0-15 9-10 14M11-10C16 0 15 9 10 14', null, '#e9a94a', 2.4);
  shape(g, 'M-13-9L-8-17H8L13-9Z', '#f0b04f', INK, 2.2); shape(g, 'M-5-17C-5-25 5-25 5-17', null, INK, 4.5); shape(g, 'M-5-17C-5-25 5-25 5-17', null, '#f0b04f', 2);
  shape(g, 'M-13 14H13L9 20H-9Z', '#f0b04f', INK, 2.2); shape(g, 'M-8-13H6', null, '#ffe3a6', 1.8);
}
function drawLantern(s, flames, most, t) {
  if (s.hurt > 0 && Math.floor(s.hurt * 12) % 2) return;
  const k = .62 + .38 * flames / most;
  shine('rgb(255 170 70 / .55)', 95, s.x, s.y, .55 + k * .35 + Math.sin(t * 11) * .04);
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.lean * .28);
  stamp(sprite('lampBack', 70, lanternBack));
  const f = k * (1 + Math.sin(t * 13) * .06); // Wick, the flame
  ctx.save(); ctx.translate(0, 12); ctx.scale(f, f * (1 + Math.sin(t * 17) * .05)); ctx.translate(-s.lean * 2, -9);
  stamp(sprite('wick', 40, g => { shape(g, 'M0-15C4-8 9-4 9 3A9 9 0 0 1-9 3C-9-2-6-4-5-8C-3-6-1-6 0-15Z', '#ff8d3a', null); shape(g, 'M0-8C3-4 6-1 6 4A6 6 0 0 1-6 4C-6 0-2-2 0-8Z', '#ffe07a', null); for (const x of [-2.6, 2.6]) disc(g, x, 3, 1.3, INK); g.strokeStyle = INK; g.lineWidth = 1.1; g.beginPath(); g.arc(0, 5, 1.7, .2, Math.PI - .2); g.stroke(); }));
  ctx.restore();
  stamp(sprite('lampFront', 70, lanternFront));
  ctx.restore();
  for (let i = 0; i < s.glass; i++) { ctx.strokeStyle = `rgb(170 230 255 / ${.75 - i * .25})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, 27 + i * 4, t * 1.5, t * 1.5 + 5); ctx.stroke(); }
  if (s.snare > 0) stamp(sprite('snared', 60, webArt), s.x, s.y);
}
function webArt(g) { g.strokeStyle = 'rgb(240 255 235 / .9)'; g.lineWidth = 1.4; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 24, Math.sin(a) * 24); g.stroke(); } for (const r of [9, 16, 23]) { g.beginPath(); for (let i = 0; i <= 8; i++) { const a = i / 8 * TAU, b = a - TAU / 16; if (i) g.quadraticCurveTo(Math.cos(b) * r * .8, Math.sin(b) * r * .8, Math.cos(a) * r, Math.sin(a) * r); else g.moveTo(r, 0); } g.stroke(); } }

// ---- shots: ours are long and gold, theirs are round and pink with a dark rim ----
const boltArt = (r, h, a, b) => g => { const f = g.createLinearGradient(0, -h, 0, h); f.addColorStop(0, '#fff'); f.addColorStop(.35, a); f.addColorStop(1, 'rgb(255 150 60 / 0)'); g.fillStyle = f; g.beginPath(); g.ellipse(0, 0, r, h, 0, 0, TAU); g.fill(); if (b) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, -h * .5, r * .45, h * .3, 0, 0, TAU); g.fill(); } };
function drawShots(g, t) {
  for (const b of g.bolts) {
    ctx.save(); ctx.translate(b.x, b.y); if (b.vx) ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2);
    if (b.beam) stamp(sprite('beamBolt', 130, boltArt(15, 60, '#ffe07a', true))); else stamp(b.star ? sprite('starBolt', 24, boltArt(2.6, 10, '#bfe9ff')) : sprite('bolt', 40, boltArt(4, 18, '#ffd766', true)));
    ctx.restore();
  }
  for (const d of g.dust) {
    if (d.kind === 'silk') { stamp(sprite('silk', 28, c => { disc(c, 0, 0, 10, '#f4ffe8', INK, 2); c.strokeStyle = '#8fc47a'; c.lineWidth = 1.4; for (const a of [-5, 0, 5]) { c.beginPath(); c.ellipse(0, 0, 9, 3 + Math.abs(a) * .6, a * .2, 0, TAU); c.stroke(); } }), d.x, d.y); continue; }
    stamp(sprite('dust', 24, c => { disc(c, 0, 0, 9, 'rgb(18 8 50 / .85)'); disc(c, 0, 0, 7.2, '#ff3d9a'); disc(c, 0, 0, 7.2, null, '#ffc2e2', 1.3); disc(c, 0, 0, 3, '#fff'); }), d.x, d.y);
  }
  for (const k of g.silk) { ctx.globalAlpha = Math.min(1, k.t); ctx.save(); ctx.translate(k.x, k.y); ctx.scale(1.5, .45); stamp(sprite('patch', 60, webArt)); ctx.restore(); ctx.globalAlpha = 1; }
  for (const b of g.beams) {
    const on = b.t > b.warn, left = b.x - b.w / 2;
    if (!on) { ctx.fillStyle = `rgb(190 210 255 / ${.1 + .12 * b.t / b.warn + Math.sin(t * 22) * .04})`; ctx.fillRect(left, 0, b.w, g.h); ctx.setLineDash([10, 9]); ctx.strokeStyle = '#dfe7ff'; ctx.lineWidth = 2; ctx.strokeRect(left, -5, b.w, g.h + 10); ctx.setLineDash([]); }
    else { const k = Math.min(1, (b.t - b.warn) * 12, (b.warn + b.on - b.t) * 8), f = ctx.createLinearGradient(left, 0, left + b.w, 0); f.addColorStop(0, 'rgb(130 150 255 / .2)'); f.addColorStop(.5, '#fff'); f.addColorStop(1, 'rgb(130 150 255 / .2)'); ctx.globalAlpha = k; ctx.fillStyle = f; ctx.fillRect(left, 0, b.w, g.h); ctx.globalAlpha = 1; }
  }
}

// ---- bosses ----
const BOSS_WING = {
  lampeater: g => {
    for (const [d, f] of [['M8 6C40 6 82 22 74 52C64 60 58 50 52 62C44 74 34 60 28 62C16 56 8 30 6 14Z', '#8c3b2e'], ['M8 4C18-38 64-70 104-58C122-44 110-30 116-18C104-10 108 4 92 6C72 20 30 16 8 10Z', '#d98a3a']]) {
      const p = shape(g, d, f, null); g.save(); g.clip(p); g.strokeStyle = '#ffd58a'; g.lineWidth = 5; g.globalAlpha = .7; g.save(); g.scale(.82, .82); g.stroke(new Path2D(d)); g.restore();
      g.globalAlpha = .3; g.strokeStyle = INK; g.lineWidth = 2; for (let i = -6; i < 8; i++) { g.beginPath(); g.moveTo(0, 4); g.lineTo(130, i * 17); g.stroke(); } g.restore(); shape(g, d, null, INK, 4);
    }
    disc(g, 72, -26, 19, INK); disc(g, 72, -26, 15, '#ffe3a0'); disc(g, 72, -26, 9, '#c2402f'); disc(g, 72, -26, 4, INK); disc(g, 50, 36, 9, INK); disc(g, 50, 36, 6, '#ffe3a0');
  },
  mooneater: g => {
    for (const [d, f] of [['M8 8C50 4 128 20 124 62C118 84 100 70 92 88C78 100 66 80 54 84C28 74 10 40 6 18Z', '#3a2a8f'], ['M8 4C24-44 92-84 158-66C178-48 160-34 168-16C150-6 156 14 132 16C96 32 36 24 8 12Z', '#6a55d8']]) {
      const p = shape(g, d, f, null); g.save(); g.clip(p); g.strokeStyle = '#cfd6ff'; g.lineWidth = 5; g.globalAlpha = .55; for (const k of [.78, .9]) { g.save(); g.scale(k, k); g.stroke(new Path2D(d)); g.restore(); }
      g.globalAlpha = .9; g.fillStyle = '#fff3d1'; for (let i = 0; i < 46; i++) { const r = .8 + (i * 7 % 5) * .35; g.fillRect((i * 53) % 170, -80 + (i * 97) % 180, r, r); } g.restore(); shape(g, d, null, INK, 4);
    }
    for (const [x, y, r] of [[66, 54, 11], [96, 50, 8]]) { disc(g, x, y, r, '#ffe9a8', INK, 3); disc(g, x + r * .4, y - r * .3, r * .8, '#3a2a8f'); }
  },
};
function drawBoss(B, g, t) {
  if (B.key === 'hundredfoot') return drawCrawler(B, g, t);
  const big = B.key === 'mooneater', flap = (big ? .93 : .88) + Math.sin(t * (B.charge ? 26 : 4)) * (big ? .05 : .12), k = big && !g.wide ? .84 : 1;
  ctx.save(); ctx.translate(B.x, B.y);
  shine(big ? 'rgb(120 130 255 / .5)' : 'rgb(255 140 50 / .5)', 170, 0, 0, .7);
  const wing = sprite('bw' + B.key, big ? 372 : 260, BOSS_WING[B.key]), body = B.parts.find(p => p.kind === 'body'), lit = body.flash > 0;
  for (const s of [1, -1]) { ctx.save(); ctx.scale(s * flap * k, k); stamp(lit ? whiteOf('bw' + B.key, wing) : wing); ctx.restore(); }
  const look = clamp((g.ship.x - B.x) / 60, -1, 1), b = sprite('bb' + B.key, 150, big ? moonBody : lampBody);
  stamp(lit ? whiteOf('bb' + B.key, b) : b);
  if (!big) { // the lamps it swallowed glow in its belly
    for (const [x, y, i] of [[-9, -14, 0], [10, -6, 1], [-4, 6, 2]]) { shine('rgb(255 200 90 / .9)', 18, x, y, .6 + Math.sin(t * 6 + i * 2) * .3); }
  }
  for (const s of [-1, 1]) { const y = big ? 27 : 35, x = s * (big ? 9 : 14), r = big ? 7.5 : 11; disc(ctx, x, y, r, B.hurt > 0 ? '#ffb0b0' : '#fff8dc', INK, 2.6); if (B.hurt > 0) { ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke(); } else disc(ctx, x + look * r * .35, y + r * .3, r * .48, INK); }
  ctx.strokeStyle = INK; ctx.lineWidth = 3.5; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 3, big ? 21 : 27); ctx.lineTo(s * (big ? 18 : 27), big ? 15 : 20); ctx.stroke(); }
  if (body.shut) { ctx.globalAlpha = .8; stamp(sprite('bshut', 90, c => { disc(c, 0, 0, 38, 'rgb(90 95 224 / .35)', '#ffe9a8', 3); })); ctx.globalAlpha = 1; }
  ctx.restore();
  for (const p of B.parts) if (p.kind === 'eye') {
    if (p.hp > 0) { stamp(sprite('eye', 70, c => { disc(c, 0, 0, 28, '#ffe9a8', INK, 4); disc(c, 0, 0, 20, '#ff5d7a'); disc(c, 0, 0, 20, null, '#8c1f4f', 2.5); c.strokeStyle = '#ffc2cf'; c.lineWidth = 1.5; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 11, Math.sin(a) * 11); c.lineTo(Math.cos(a) * 18, Math.sin(a) * 18); c.stroke(); } }), p.x, p.y); const a = g.aimAt(p); disc(ctx, p.x + Math.cos(a) * 8, p.y + Math.sin(a) * 8, 9.5, INK); disc(ctx, p.x + Math.cos(a) * 8 - 3, p.y + Math.sin(a) * 8 - 3, 2.6, '#fff'); if (p.flash > 0) disc(ctx, p.x, p.y, 28, 'rgb(255 255 255 / .75)'); }
    else stamp(sprite('eyeOut', 70, c => { disc(c, 0, 0, 26, '#4a3aa8', INK, 4); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.arc(0, -6, 17, .5, Math.PI - .5); c.stroke(); c.lineWidth = 3; for (const x of [-10, 0, 10]) { c.beginPath(); c.moveTo(x, 10 - Math.abs(x) * .2); c.lineTo(x * 1.2, 17); c.stroke(); } }), p.x, p.y);
  }
}
function fuzz(g, y, r, fill, n = 26) { g.fillStyle = fill; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n / 2 * TAU, k = i % 2 ? r : r * .84; g.lineTo(Math.cos(a) * k, y + Math.sin(a) * k * .72); } g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); }
function feelers(g, y, c, k) { for (const s of [-1, 1]) { g.strokeStyle = INK; g.lineWidth = 6; const draw = () => { g.beginPath(); g.moveTo(s * 7, y); g.quadraticCurveTo(s * 14 * k, y + 20 * k, s * 30 * k, y + 20 * k); g.stroke(); }; draw(); g.strokeStyle = c; g.lineWidth = 2.8; draw(); g.lineWidth = 2; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(s * (6 + i * 4.2 * k), y + (6 + i * 2.6) * k); g.lineTo(s * (4 + i * 5 * k), y + (14 + i * 3) * k); g.stroke(); } } }
function lampBody(g) { // head at the bottom, towards you
  feelers(g, 40, '#ffd58a', 1);
  oval(g, 0, -8, 27, 38, '#a8452f', INK, 4); oval(g, 0, -6, 20, 28, 'rgb(255 190 90 / .75)', '#ffd58a', 2.5);
  for (const [x, y] of [[-9, -14], [10, -6], [-4, 6]]) { shape(g, `M${x - 4} ${y - 5}H${x + 4}L${x + 5.5} ${y + 5}H${x - 5.5}Z`, '#fff3b0', '#7a3018', 1.8); shape(g, `M${x - 3} ${y - 8}H${x + 3}`, null, '#7a3018', 2); }
  fuzz(g, 20, 27, '#ffd9a0'); oval(g, 0, 36, 22, 17, '#a8452f', INK, 3.5);
  shape(g, 'M-10 46Q0 55 10 46Q5 49 0 49T-10 46Z', '#2a0f20', INK, 2); shape(g, 'M-5 48L-3 52L-1 49M1 49L3 52L5 48', '#fff', null);
}
function moonBody(g) {
  feelers(g, 32, '#cfd6ff', .9);
  oval(g, 0, -14, 17, 40, '#2a1f78', INK, 4); g.strokeStyle = '#cfd6ff'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-12 + i * .6, -44 + i * 9); g.quadraticCurveTo(0, -38 + i * 9, 12 - i * .6, -44 + i * 9); g.stroke(); }
  fuzz(g, 6, 24, '#e6e3ff'); oval(g, 0, 27, 18, 14, '#2a1f78', INK, 3.5);
  shape(g, 'M-16-2A17 17 0 1 0 16-2A13 13 0 1 1-16-2Z', '#ffe9a8', INK, 3);
}
function drawCrawler(B, g, t) {
  const segs = B.parts.filter(p => p.kind === 'seg' && p.hp > 0 && p.set), head = B.parts[0];
  for (let i = segs.length - 1; i >= 0; i--) {
    const p = segs[i], n = segs[i - 1] || head, a = Math.atan2(n.y - p.y, n.x - p.x);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
    const s = sprite('seg' + i % 2, 64, c => {
      c.strokeStyle = INK; c.lineWidth = 5; for (const y of [-1, 1]) { c.beginPath(); c.moveTo(0, y * 12); c.lineTo(-4, y * 24); c.stroke(); } c.strokeStyle = '#ffd766'; c.lineWidth = 2.4; for (const y of [-1, 1]) { c.beginPath(); c.moveTo(0, y * 12); c.lineTo(-4, y * 24); c.stroke(); }
      disc(c, 0, 0, 17, i % 2 ? '#46c9a0' : '#a4e06a', INK, 3); c.save(); c.beginPath(); c.arc(0, 0, 15.5, 0, TAU); c.clip(); c.fillStyle = i % 2 ? '#2a9c86' : '#6cbc4c'; c.fillRect(-17, -20, 12, 40); c.restore();
      disc(c, 3, 0, 5.5, '#fff3d1', INK, 2); disc(c, 3, 0, 2.2, '#ff5d7a');
    });
    stamp(p.flash > 0 ? whiteOf('seg' + i % 2, s) : s);
    ctx.restore();
  }
  if (head.hp <= 0) return;
  ctx.save(); ctx.translate(head.x, head.y); ctx.rotate(head.a - Math.PI / 2);
  const h = sprite('chead', 90, c => {
    feelers(c, 12, '#ffd766', .8);
    for (const s of [-1, 1]) shape(c, `M${s * 7} 17Q${s * 19} 24 ${s * 7} 32Q${s * 10} 24 ${s * 3} 20Z`, '#ffd766', INK, 2.5);
    disc(c, 0, 0, 23, '#ff8a5c', INK, 3.5); oval(c, 0, -11, 15, 8, '#ffb58a');
  });
  stamp(head.flash > 0 ? whiteOf('chead', h) : h);
  for (const s of [-1, 1]) { disc(ctx, s * 9, 7, 7.5, '#fff8dc', INK, 2.5); disc(ctx, s * 9, 9.5, 3.4, INK); }
  if (head.shut) stamp(sprite('mask', 70, c => { shape(c, 'M-22-3Q-22-25 0-25Q22-25 22-3L15 0Q0-7-15 0Z', '#e6e3ff', INK, 3); shape(c, 'M0-23V-6M-12-20L-9-4M12-20L9-4', null, '#8d86c9', 2); }));
  ctx.restore();
}

// ---- the sky over town ----
const ACTS = [['#0c1445', '#22307f', '#6a4fa0', '#e58a7c'], ['#06222f', '#0f4f5f', '#3c7f7a', '#e2c27a'], ['#1b0b36', '#451a5e', '#8a3167', '#f08a5c'], ['#14224f', '#3c5a9c', '#e39a8f', '#ffe0a0']]; // the last is the dawn
function paintSky(act) {
  const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
  const g = c.getContext('2d'), { w, h, s } = view, rng = seeded('sky' + act), [a, b, d, e] = ACTS[act];
  g.scale(view.dpr, view.dpr); g.lineCap = g.lineJoin = 'round';
  const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, a); f.addColorStop(.55, b); f.addColorStop(.88, d); f.addColorStop(1, e); g.fillStyle = f; g.fillRect(0, 0, w, h);
  // a milky band of specks
  for (let i = 0; i < w * h / 900; i++) { const x = rng() * w, band = h * .62 - x * h / w * .45, y = rng() < .55 ? band + (rng() + rng() - 1) * h * .2 : rng() * h * .85; g.fillStyle = `rgb(255 245 220 / ${.12 + rng() * .4})`; const r = rng() ** 3 * 1.5 + .4; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  // the chart: rings, ticks and a star figure
  const R = Math.min(w, h) * .46, X = w / 2, Y = h * .36; g.strokeStyle = 'rgb(247 220 154 / .17)'; g.lineWidth = 1.2;
  for (const k of [1, .94, .6]) { g.beginPath(); g.arc(X, Y, R * k, 0, TAU); g.stroke(); }
  for (let i = 0; i < 72; i++) { const q = i / 72 * TAU, k = i % 6 ? .97 : .9; g.beginPath(); g.moveTo(X + Math.cos(q) * R, Y + Math.sin(q) * R); g.lineTo(X + Math.cos(q) * R * k, Y + Math.sin(q) * R * k); g.stroke(); }
  const fig = Array.from({ length: 7 }, (_, i) => { const q = i * 2.4 + act, k = R * (.2 + rng() * .62); return [X + Math.cos(q) * k, Y + Math.sin(q) * k]; }).sort((p, q) => p[0] - q[0]);
  g.beginPath(); fig.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.fillStyle = 'rgb(247 220 154 / .5)'; for (const [x, y] of fig) g.fill(new Path2D(starPath(x, y, 4.5 * s, .4)));
  if (act < 3) { // the moon, more eaten every act
    const m = Math.min(w, h) * .085, mx = w * .82, my = h * (w > h ? .24 : .17); g.save(); g.beginPath(); g.arc(mx, my, m, 0, TAU); g.clip(); g.globalAlpha = .5; g.fillStyle = '#fff1c9'; g.fillRect(mx - m, my - m, m * 2, m * 2); g.fillStyle = 'rgb(226 196 140 / .6)'; for (const [x, y, r] of [[-.3, -.2, .22], [.25, .3, .28], [-.2, .45, .14]]) { g.beginPath(); g.arc(mx + x * m, my + y * m, r * m, 0, TAU); g.fill(); }
    g.globalAlpha = 1; g.fillStyle = a; for (let i = 0; i < 2 + act * 3; i++) { const q = -1.1 + i * .42; g.beginPath(); g.arc(mx + Math.cos(q) * m, my + Math.sin(q) * m, m * .36, 0, TAU); g.fill(); } g.restore();
  } else { const m = Math.min(w, h) * .2; g.fillStyle = '#fff1c9'; g.beginPath(); g.arc(X, h * .93, m, 0, TAU); g.fill(); }
  // the town: two rows of roofs under the lantern
  const line = view.y + (w > h ? view.H - 30 : view.H * .875) * s;
  for (const [lift, color, lit] of [[1, act === 3 ? '#7a5688' : '#241b58', .25], [0, '#120c33', .5]]) {
    let x = -rng() * 40 * s; const base = line - lift * 15 * s;
    while (x < w) {
      const W = (38 + rng() * 42) * s, H = (rng() * 20 - 8) * s, y = base - H, roof = (12 + rng() * 20) * s, kind = rng();
      g.fillStyle = color; g.beginPath(); g.moveTo(x, h + 5); g.lineTo(x, y);
      if (kind < .6) g.lineTo(x + W / 2, y - roof); else if (kind < .8) { g.lineTo(x + W * .25, y - roof * .8); g.lineTo(x + W * .75, y - roof * .8); } else g.quadraticCurveTo(x + W / 2, y - roof * 2, x + W, y);
      g.lineTo(x + W, y); g.lineTo(x + W, h + 5); g.fill(); g.fillRect(x + W * .7, y - roof * .9, 5 * s, roof);
      for (let wy = y + 9 * s; wy < h; wy += 21 * s) for (let wx = x + 7 * s; wx < x + W - 12 * s; wx += 14 * s) if (rng() < lit * .55) { g.fillStyle = rng() < .7 ? '#ffc45e' : '#ff9a5c'; g.globalAlpha = .55 + rng() * .4; g.fillRect(wx, wy, 6 * s, 9 * s); g.globalAlpha = 1; }
      x += W - 1;
    }
  }
  twinkles = Array.from({ length: 34 }, () => ({ x: rng() * w, y: rng() * h * .75, r: 1 + rng() * 2.4, p: rng() * 9 }));
  sky = c; skyAct = act;
}
function drawSky(act, t) {
  if (!sky || skyAct !== act) paintSky(act);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(sky, 0, 0);
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); ctx.fillStyle = '#fff6d8';
  for (const k of twinkles) { const a = .5 + .5 * Math.sin(t * 1.4 + k.p); ctx.globalAlpha = a * .8; const r = k.r * (.6 + a); ctx.beginPath(); ctx.moveTo(k.x, k.y - r * 2); ctx.quadraticCurveTo(k.x, k.y, k.x + r * 2, k.y); ctx.quadraticCurveTo(k.x, k.y, k.x, k.y + r * 2); ctx.quadraticCurveTo(k.x, k.y, k.x - r * 2, k.y); ctx.quadraticCurveTo(k.x, k.y, k.x, k.y - r * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
}

// ---- effects ----
function puffs(x, y, n, color, v = 130) { for (let i = 0; i < n && fx.length < 320; i++) { const a = Math.random() * TAU, k = v * (.3 + Math.random()); fx.push({ kind: 'bit', x, y, vx: Math.cos(a) * k, vy: Math.sin(a) * k, r: 1.5 + Math.random() * 3, color: Array.isArray(color) ? color[i % color.length] : color, t: 0, life: .35 + Math.random() * .5 }); } }
const ripple = (x, y, r, color = '#fff3d1', life = .4) => fx.push({ kind: 'ring', x, y, r, color, t: 0, life });
const words = (text, x, y, size = 15, color = '#fff3d1') => fx.push({ kind: 'text', text, x: clamp(x, 30, view.W - 30), y, size, color, t: 0, life: .9 });
// What an event looks like. ui.js calls this for each one, and the sounds separately.
function showEvent(e, g) {
  const T = WINGS[e.kind];
  if (e.type === 'kill') { puffs(e.x, e.y, 13, [T.a, T.b, T.band, T.fuzz]); ripple(e.x, e.y, 26, T.band, .25); }
  else if (e.type === 'points') words(e.n, e.x, e.y, e.n >= 1000 ? 24 : e.n >= 300 ? 17 : 13, e.n >= 1000 ? '#ffd766' : '#fff3d1');
  else if (e.type === 'sting') puffs(e.x, e.y + (e.boss ? 16 : 8), e.boss ? 1 : 3, '#fff3d1', 80);
  else if (e.type === 'tink') puffs(e.x, e.y, 2, '#aab2ff', 120);
  else if (e.type === 'ring') ripple(e.x, e.y, e.r, '#ffd766');
  else if (e.type === 'blast') { ripple(e.x, e.y, e.r, '#ff9a4d', .3); puffs(e.x, e.y, 5, ['#ff9a4d', '#ffd766'], e.r * 3); }
  else if (e.type === 'caught') { puffs(e.x, e.y, 16, ['#ffd766', '#fff3d1']); ripple(e.x, e.y, 44, '#ffd766'); words(e.full ? 'Sent home!' : 'Got you!', e.x, e.y - 40, 19, '#ffd766'); }
  else if (e.type === 'freed') ripple(e.x, e.y, 38, '#ffd766');
  else if (e.type === 'knock') { puffs(e.x, e.y, 10, ['#ffd766', '#ff6b7d']); view.shake = Math.max(view.shake, 4); }
  else if (e.type === 'snatched') words('Stolen!', e.x, e.y, 18, '#ff8fa0');
  else if (e.type === 'lost') words('Lost…', e.x, clamp(e.y, 70, g.h - 60), 18, '#aab2ff');
  else if (e.type === 'hit') { puffs(e.x, e.y, 24, ['#ff9a4d', '#ffd766', '#ff6b7d'], 220); view.shake = 9; flash = .22; }
  else if (e.type === 'glass') { puffs(e.x, e.y, 20, ['#c8f0ff', '#fff'], 220); view.shake = 4; }
  else if (e.type === 'flare') flash = .45;
  else if (e.type === 'silk') puffs(e.x, e.y, 8, '#f4ffe8', 90);
  else if (e.type === 'part') { puffs(e.x, e.y, 22, ['#ffd766', '#ff8a6b', '#fff'], 220); ripple(e.x, e.y, 60); view.shake = Math.max(view.shake, 5); }
  else if (e.type === 'phase') { ripple(e.x, e.y, 170, '#ff8a6b', .6); view.shake = 9; }
  else if (e.type === 'thud') { view.shake = 10; ripple(e.x, e.y, 90); }
  else if (e.type === 'bossdown') { for (let i = 0; i < 5; i++) { ripple(e.x, e.y, 70 + i * 55, ['#ffd766', '#ff8a6b', '#fff3d1'][i % 3], .5 + i * .15); puffs(e.x + (Math.random() - .5) * 120, e.y + (Math.random() - .5) * 60, 26, ['#ffd766', '#ff8a6b', '#8f9bff', '#fff'], 300); } view.shake = 14; flash = .5; }
  else if (e.type === 'over') puffs(g.ship.x, g.ship.y, 40, ['#ffd766', '#ff9a4d', '#8f8fb8'], 160);
}
function drawFx(dt) {
  for (const p of fx) {
    p.t += dt; const k = p.t / p.life; if (k >= 1) continue;
    if (p.kind === 'bit') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 2.5 * dt; p.vy = p.vy * (1 - 2.5 * dt) + 60 * dt; ctx.globalAlpha = 1 - k * k; ctx.fillStyle = p.color; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * .6, p.vx * .02 + p.t * 5, 0, TAU); ctx.fill(); }
    else if (p.kind === 'ring') { ctx.globalAlpha = (1 - k) * .9; ctx.strokeStyle = p.color; ctx.lineWidth = 4 * (1 - k) + 1; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - (1 - k) ** 3), 0, TAU); ctx.stroke(); }
    else { ctx.globalAlpha = Math.min(1, (1 - k) * 2.5); ctx.font = `${p.size}px "Macondo", serif`; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.fillStyle = p.color; const y = p.y - 26 * (1 - (1 - k) ** 2); ctx.strokeText(p.text, p.x, y); ctx.fillText(p.text, p.x, y); }
  }
  ctx.globalAlpha = 1;
  fx = fx.filter(p => p.t < p.life);
}

// One frame. dt: seconds since the last one (0 while paused).
function draw(g, dt, shakeOn = true) {
  view.t += dt; view.shake = Math.max(0, view.shake - dt * 30); flash = Math.max(0, flash - dt * 1.6);
  const t = view.t;
  drawSky(!g ? 0 : g.state === 'won' ? 3 : Math.floor((g.night - 1) / 3) % 3, t);
  const k = view.s * view.dpr, sh = shakeOn ? view.shake : 0;
  ctx.setTransform(k, 0, 0, k, (view.x + (Math.random() - .5) * sh * .4) * view.dpr, (view.y + (Math.random() - .5) * sh) * view.dpr);
  ctx.lineJoin = ctx.lineCap = 'round';
  if (g) {
    if (g.boss) drawBoss(g.boss, g, t);
    for (const m of g.moths) if (m.state !== 'dive' && m.x > -60) drawMoth(m, t);
    for (const m of g.moths) if (m.state === 'dive') drawMoth(m, t);
    if (g.state !== 'over') {
      const s = g.ship;
      ctx.strokeStyle = 'rgb(255 215 102 / .45)'; ctx.lineWidth = 1.5; // the line that makes them a constellation
      for (const side of [0, 1]) { const row = g.stars.filter((_, i) => i % 2 === side); if (row.length) { ctx.beginPath(); ctx.moveTo(s.x, s.y); for (const o of row) ctx.lineTo(o.x, o.y); ctx.stroke(); } }
      for (const o of g.stars) { shine('rgb(255 205 90 / .6)', 24, o.x, o.y, .6); ctx.globalAlpha = o.safe > 0 ? .6 : 1; drawStar(o.x, o.y, .84, t, 'calm', o.id); ctx.globalAlpha = 1; }
      drawLantern(s, g.flames, g.stats.flames, t);
    }
    for (const f of g.falling) { shine('rgb(255 205 90 / .8)', 42, f.x, f.y, .7 + Math.sin(t * 8) * .2); drawStar(f.x, f.y, 1.1, t, f.up ? 'sad' : 'calm'); if (!f.up) { ctx.strokeStyle = `rgb(255 215 102 / ${.25 + .15 * Math.sin(t * 6)})`; ctx.lineWidth = 1.5; ctx.setLineDash([3, 8]); ctx.beginPath(); ctx.moveTo(f.x, f.y + 18); ctx.lineTo(f.x, g.ship.y + 20); ctx.stroke(); ctx.setLineDash([]); } }
    drawShots(g, t);
  }
  else { // the title screen: a few moths about, and the last lamp
    const W = view.W, H = view.H, wide = W > H;
    ['dusty', 'weaver', 'puff', 'dusty', 'snatcher', 'eclipse', 'needle'].forEach((type, i) => {
      const at = q => [W / 2 + Math.sin(q * .31 + i * 2.1) * W * (wide ? .46 : .42), H * (wide ? .36 : .17) + Math.sin(q * .47 + i * 1.3) * H * (wide ? .26 : .085)], [x, y] = at(t), [nx, ny] = at(t + .05);
      drawMoth({ type, id: i, x, y, state: 'menu', rot: Math.atan2(ny - y, nx - x) - Math.PI / 2, flash: 0, r: 14, max: 1, hp: 1 }, t);
    });
    drawLantern({ x: W / 2 + Math.sin(t * .4) * W * .3, y: (wide ? H - 42 : H * .87) + Math.sin(t) * 4, hurt: 0, lean: Math.cos(t * .4) * .5, glass: 0, snare: 0 }, 1, 1, t);
  }
  drawFx(dt);
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  if (flash > 0) { ctx.fillStyle = `rgb(255 235 190 / ${flash * (shakeOn ? 1 : .25)})`; ctx.fillRect(0, 0, view.w, view.h); }
}
// A moth's picture for the menus.
function mothPicture(type, px = 76) {
  const c = document.createElement('canvas'); c.width = c.height = px * 2; const g = c.getContext('2d');
  g.scale(px / 44, px / 44); g.translate(44, 44); g.lineJoin = g.lineCap = 'round';
  for (const s of [1, -1]) { g.save(); g.scale(s, 1); wingArt(g, WINGS[type]); g.restore(); }
  bodyArt(g, type); return c.toDataURL();
}
