// Every sound and the music, made in the browser: bells for stars, soft thuds for moths, a slow music box.
const Sound = (() => {
  let ac = null, out = null, musicOut = null, next = 0, step = 0, lastShot = 0, lastSting = 0;
  const on = { sound: true, music: true };
  const note = n => 220 * 2 ** (n / 12); // semitones above A3
  const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
  function unlock() {
    if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); out.connect(ac.destination); musicOut = ac.createGain(); musicOut.gain.value = .5; musicOut.connect(out); } catch {}
    if (ac?.state === 'suspended') ac.resume();
  }
  function tone(f, to, dur, { type = 'sine', vol = .1, at = 0, dest = out } = {}) {
    const o = ac.createOscillator(), g = ac.createGain(), t = (dest === musicOut ? 0 : ac.currentTime) + at;
    o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + .02);
  }
  let hiss = null;
  function noise(dur, vol, from, to = from) {
    if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
    s.buffer = hiss; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .5, dur);
  }
  const bell = (n, at = 0, vol = .1) => { tone(note(n), note(n), .6, { vol, at }); tone(note(n) * 2.76, note(n) * 2.76, .25, { vol: vol * .3, at }); };
  const S = {
    shot() { const t = ac.currentTime; if (t - lastShot < .09) return; lastShot = t; tone(880, 420, .06, { type: 'triangle', vol: .022 }); },
    beam() { tone(1400, 200, .3, { type: 'sawtooth', vol: .04 }); },
    sting() { const t = ac.currentTime; if (t - lastSting < .05) return; lastSting = t; tone(300, 180, .05, { type: 'square', vol: .02 }); },
    tink() { tone(2200, 2000, .07, { type: 'triangle', vol: .035 }); },
    kill(e) { noise(.16, .16, 1400, 350); tone(e.diving ? 520 : 380, 110, .15, { type: 'triangle', vol: .1 }); },
    caught(e) { [0, 1, 2].forEach(i => bell(SCALE[Math.min(7, e.n) + i] + 12, i * .07, .1)); },
    freed() { bell(24, 0, .08); bell(19, .08, .06); },
    knock() { noise(.2, .25, 900, 200); tone(700, 200, .25, { type: 'square', vol: .05 }); },
    snatched() { [12, 8, 5].forEach((n, i) => tone(note(n), note(n), .16, { type: 'triangle', vol: .1, at: i * .1 })); },
    flee() { [17, 12, 17, 12].forEach((n, i) => tone(note(n), note(n), .08, { type: 'square', vol: .035, at: i * .1 })); },
    lost() { tone(440, 150, .7, { vol: .1 }); },
    hunt() { tone(180, 420, .3, { type: 'sawtooth', vol: .035 }); },
    aim() { [0, .12, .24].forEach(at => tone(1200, 1200, .05, { type: 'square', vol: .03, at })); },
    dive() { noise(.5, .05, 1800, 300); },
    hit() { noise(.5, .5, 500, 80); tone(200, 45, .5, { type: 'sawtooth', vol: .16 }); },
    glass() { [31, 36, 29, 34].forEach((n, i) => bell(n, i * .03, .07)); noise(.3, .2, 5000, 2500); },
    swap(e) { if (e.n) { tone(e.tight ? 420 : 640, e.tight ? 640 : 420, .1, { type: 'triangle', vol: .08 }); } },
    flare() { noise(.7, .35, 300, 5000); bell(24, 0, .1); bell(31, .05, .1); },
    blast() { noise(.2, .1, 600, 120); },
    silk() { noise(.25, .1, 2500, 600); },
    warn() { [0, .3, .6].forEach(at => tone(330, 330, .12, { type: 'triangle', vol: .08, at })); },
    boss() { [0, -2, -5].forEach((n, i) => tone(note(n - 12), note(n - 12), .5, { type: 'sawtooth', vol: .09, at: i * .35 })); },
    phase() { noise(.6, .35, 200, 1200); tone(110, 60, .6, { type: 'sawtooth', vol: .15 }); },
    part() { noise(.35, .3, 800, 120); bell(12, 0, .08); },
    thud() { noise(.3, .5, 150, 50); },
    summon() { noise(.5, .09, 400, 1800); },
    bossdown() { noise(1.2, .5, 900, 60); [0, 3, 7, 12, 15, 19, 24].forEach((n, i) => bell(n + 12, .15 + i * .09, .1)); },
    night() { bell(7, 0, .09); bell(14, .15, .09); bell(19, .3, .09); },
    choice() { [0, 7, 12, 16].forEach((n, i) => bell(n + 12, i * .08, .08)); },
    won() { [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => bell(n + 7, i * .13, .1)); },
    over() { [12, 7, 3, 0, -5].forEach((n, i) => tone(note(n), note(n), .5, { type: 'triangle', vol: .12, at: i * .2 })); },
    pick() { bell(19, 0, .09); bell(24, .07, .09); },
    tap() { tone(600, 500, .05, { type: 'triangle', vol: .06 }); },
  };
  function play(e) { if (on.sound && ac?.state === 'running') S[e.type]?.(e); }
  // A music box over a slow bass. mood: 0-2 the act, 'boss', or null for the menu.
  const TUNES = [[0, 4, 2, 5, 3, 6, 4, 2], [5, 3, 4, 2, 6, 4, 3, 1], [7, 5, 6, 3, 5, 2, 4, 0]], BASS = [[0, 0, -4, -2], [-5, -5, 0, -2], [0, -2, -4, -5]];
  function music(mood, quiet) {
    if (!on.music || ac?.state !== 'running') { next = 0; return; }
    const boss = mood === 'boss', act = boss ? 2 : mood || 0, beat = boss ? .17 : mood === null ? .34 : .25;
    if (next < ac.currentTime) next = ac.currentTime + .05;
    musicOut.gain.setTargetAtTime(quiet ? .18 : .5, ac.currentTime, .1);
    while (next < ac.currentTime + .15) {
      const bar = Math.floor(step / 16), i = step % 16, root = BASS[act][bar % 4];
      if (i % 2 === 0 && (i % 8 !== 6 || bar % 2)) { const n = SCALE[(TUNES[act][i / 2] + bar * 3) % 8] + 12; tone(note(n), note(n), .5, { vol: .045, at: next, dest: musicOut }); tone(note(n + 12), note(n + 12), .18, { vol: .014, at: next, dest: musicOut }); }
      if (i % 8 === 0 || (boss && i % 4 === 2)) tone(note(root - 24), note(root - 24), beat * (boss ? 1.5 : 5), { type: 'triangle', vol: .11, at: next, dest: musicOut });
      if (boss && i % 4 === 0) tone(120, 40, .1, { vol: .16, at: next, dest: musicOut });
      step++; next += beat;
    }
  }
  return { unlock, play, music, on };
})();
