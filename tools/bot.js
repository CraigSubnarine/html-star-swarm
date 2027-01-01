// A bot for the checks: looks a little ahead, stands where nothing will land, and lines up with something to shoot.
// skill 1 sees well; lower skill reacts later and misjudges.
const clampX = (g, x) => Math.max(20, Math.min(g.w - 20, x));
function think(g, skill, rand) {
  const s = g.ship, span = g.tight ? 20 : 12;
  let bestX = s.x, bestV = -1e9;
  // Where each diving moth will be over the next second.
  const coming = [];
  for (const m of g.moths) if (m.state === 'dive' && m.y > g.air * .3) for (const t of [.05, .2, .35, .5, .7, .9]) {
    if (t > .35 + skill * .6) break;
    const p = m.path ? along(m.path, m.d + 260 * g.pace * t) : { x: m.x + (m.vx || 0) * t, y: m.y + (m.vy || 190) * t };
    if (p.y > s.y - 45 && p.y < s.y + 30) coming.push({ x: p.x, t, r: m.r + 10 });
  }
  const goals = [...g.falling.filter(f => !f.up && f.y > g.air * .3).map(f => ({ x: f.x, w: 90 })), ...g.moths.filter(m => m.y > 0 && !m.closed).map(m => ({ x: m.x, w: m.star ? 40 : 14 })), ...(g.boss ? g.boss.parts.filter(p => p.hp > 0 && !p.shut).map(p => ({ x: p.x, w: 30 })) : [])];
  for (let k = -7; k <= 7; k++) {
    const x = clampX(g, s.x + k * 24);
    let v = -Math.abs(k) * .6;
    for (const d of g.dust) {
      if (d.kind === 'silk' || d.vy < 20) continue;
      const t = (s.y - d.y) / d.vy; if (t < -.08 || t > .5 + skill * .6) continue;
      const gap = Math.abs(d.x + d.vx * t - x) - d.r - span;
      if (gap < 12) v -= (12 - gap) * 9 / (t + .25);
    }
    for (const c of coming) { const at = s.x + Math.max(-g.speed * c.t, Math.min(g.speed * c.t, x - s.x)), gap = Math.abs(c.x - at) - c.r - 8; if (gap < 14) v -= (14 - gap) * 5 / (c.t + .25); }
    for (const b of g.beams) if (Math.abs(b.x - x) < b.w / 2 + 14) v -= 250;
    if (g.boss?.charge && Math.abs(g.boss.charge.x - x) < 75) v -= 300;
    let near = 0; for (const o of goals) near = Math.max(near, o.w * (1 - Math.min(1, Math.abs(o.x - x) / (g.w * .7))));
    v += near + (rand() - .5) * (1 - skill) * 60;
    if (v > bestV) { bestV = v; bestX = x; }
  }
  return bestX;
}
function play(g, { skill = 1, max = 1500, times = {}, hits = {}, pick } = {}) {
  const rand = g.rand; let bossT = 0, hold = 0;
  while (g.t < max && g.state !== 'over' && g.state !== 'won') {
    if (g.state === 'choice') { const o = g.offers(); g.pick(pick ? pick(o) : o[Math.floor(rand() * o.length)]); g.goOn(); }
    if (--hold <= 0) { hold = skill === 1 ? 4 : 11; g.steer(think(g, skill, rand)); }
    if (g.boss && !bossT) bossT = g.t;
    const key = g.boss?.key;
    g.update(1 / 60);
    for (const e of g.events) { if (e.type === 'hit') { const k = 'night ' + Math.min(4, g.night) + ' ' + e.by; (hits[k] ||= 0, hits[k]++); } if (e.type === 'knock') (hits.knock ||= 0, hits.knock++); if (e.type === 'caught') (hits.caught ||= 0, hits.caught++); }
    g.events.length = 0;
    if (!g.boss && bossT) { (times[key] ||= []).push(g.t - bossT); bossT = 0; }
  }
}
if (typeof module !== 'undefined') module.exports = { play, think }; else window.botThink = think;
