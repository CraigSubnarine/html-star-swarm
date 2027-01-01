// Every icon in the game, drawn like the figures on an old star chart: a gold line, flat jewel colours inside.
const icon = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="28" height="28" aria-hidden="true"><g stroke="var(--line,#f7dc9a)" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round" fill="none">${body}</g></svg>`;
// A five-pointed star with soft tips, centred on x,y.
const starPath = (x, y, r, inner = .52) => 'M' + Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, k = i % 2 ? r * inner : r; return `${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`; }).join('L') + 'Z';
const aStar = (x, y, r, fill = '#ffd766') => `<path d="${starPath(x, y, r)}" fill="${fill}"/>`;
const aFlame = (x, y, s = 1, fill = '#ff9a4d') => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-13C5-6 9-2 9 4A9 9 0 0 1-9 4C-9 0-6-2-5-6C-3-4-1-4 0-13Z" fill="${fill}"/>`;
const aMoth = (x, y, s, fill) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-2-3C-8-13-20-13-19-4C-18 3-9 3-3 2C-11 4-13 12-8 13C-4 14-2 8-1 4M2-3C8-13 20-13 19-4C18 3 9 3 3 2C11 4 13 12 8 13C4 14 2 8 1 4" fill="${fill}"/><ellipse rx="3" ry="8" fill="#26205c"/></g>`;
const aLamp = `<path d="M17 13H31L34 20V37H14V20Z" fill="#27408f"/><path d="M12 40H36M15 13H33M21 13V10A3 3 0 0 1 27 10V13"/>`;
const bolt = (x, y, h, c = '#ffe9a8') => `<path d="M${x} ${y}V${y + h}" stroke="${c}" stroke-width="4.500"/>`;

const ICONS = {
  // the game's own
  play: icon(aLamp + aFlame(24, 30, .75)),
  sun: icon('<circle cx="24" cy="24" r="9" fill="#ffd766"/><path d="M24 4V10M24 38V44M4 24H10M38 24H44M10 10L14 14M34 34L38 38M10 38L14 34M34 14L38 10"/>'),
  gear: icon('<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="6" fill="#6ec5d9"/><path d="M24 3V12M24 36V45M3 24H12M36 24H45M9 9L15 15M33 33L39 39M9 39L15 33M33 15L39 9"/>'),
  trophy: icon(`<path d="M9 36L14 15L24 27L34 15L39 36Z" fill="#8a6bff"/><path d="M9 42H39"/>${aStar(24, 11, 7)}`),
  home: icon('<path d="M30 6A19 19 0 1 0 42 32A16 16 0 0 1 30 6Z" fill="#6ec5d9"/><path d="M36 14V22M32 18H40"/>'),
  seed: icon(`<path d="M9 36L18 14L32 20L39 8M32 20L36 38"/>${[[9, 36], [18, 14], [32, 20], [39, 8], [36, 38]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#ffd766"/>`).join('')}`),
  help: icon('<path d="M16 17A8 8 0 1 1 26 25C24 26 24 28 24 31"/><path d="M24 39V39.500" stroke-width="5"/>'),
  pause: icon('<path d="M17 12V36M31 12V36" stroke-width="6"/>'),
  book: icon(`${aFlame(24, 24, 1.1)}`),
  star: icon(aStar(24, 25, 18)),
  flame: icon(aFlame(24, 27, 1.35)),
  // what the moths leave you
  twin: icon(aLamp + aFlame(19.500, 31, .5) + aFlame(28.500, 31, .5)),
  quick: icon(`<path d="M12 42L30 20" stroke="#c98d58" stroke-width="5"/>${aFlame(33, 15, .85)}<path d="M8 12H17M6 20H14"/>`),
  hot: icon(`<circle cx="24" cy="25" r="18" fill="#7a2f5f"/>${aFlame(24, 27, 1.05)}${aFlame(24, 30, .5, '#fff3d1')}`),
  long: icon(`${bolt(24, 5, 38)}${aMoth(24, 15, .7, '#6ec5d9')}${aMoth(24, 33, .7, '#8a6bff')}`),
  cinder: icon(`<path d="M24 24L24 6M24 24L40 14M24 24L41 32M24 24L24 43M24 24L8 33M24 24L8 14"/>${aFlame(24, 25, .8)}`),
  hop: icon(`<path d="M6 40L16 16L28 31L41 8" stroke="#ffe9a8" stroke-width="3.500"/><circle cx="16" cy="16" r="5" fill="#ff8a6b"/><circle cx="28" cy="31" r="5" fill="#ff8a6b"/>`),
  bright: icon(`${aStar(24, 29, 14)}<path d="M12 11V5M24 9V3M36 11V5"/>`),
  seek: icon(`<path d="M4 25Q24 6 44 25Q24 43 4 25Z" fill="#27408f"/>${aStar(24, 25, 9)}`),
  burn: icon(`${aFlame(24, 24, 1.6, '#d6455c')}${aStar(24, 29, 9)}`),
  arms: icon(`${aStar(24, 15, 11)}<path d="M6 24Q8 42 24 42Q40 42 42 24" stroke-width="4"/>`),
  ring: icon(`<circle cx="24" cy="24" r="20" stroke-dasharray="5 6"/><circle cx="24" cy="24" r="14" fill="#27408f"/>${aStar(24, 25, 9)}`),
  spare: icon(`${aStar(18, 27, 13)}<path d="M37 8V22M30 15H44" stroke-width="4"/>`),
  glass: icon(`<path d="M17 5H31V13C38 19 38 32 31 38V43H17V38C10 32 10 19 17 13Z" fill="#2f6f9e"/><path d="M18 22Q17 27 19 31" stroke="#fff"/>${aFlame(25, 30, .5)}`),
  tall: icon(`<path d="M17 8H31V41H17Z" fill="#27408f"/><path d="M13 43H35"/>${aFlame(24, 17, .42)}${aFlame(24, 26, .42)}${aFlame(24, 35, .42)}`),
  calm: icon('<path d="M24 44V14M24 30Q14 30 13 22M24 34Q34 34 35 26"/><g fill="#b9a5ff"><circle cx="24" cy="9" r="4.500"/><circle cx="18" cy="15" r="4.500"/><circle cx="30" cy="15" r="4.500"/><circle cx="12" cy="20" r="3.500"/><circle cx="36" cy="24" r="3.500"/></g>'),
  flare: icon(`<path d="M24 3L28 17L41 8L32 21L46 24L32 28L41 41L28 32L24 46L20 32L7 41L16 28L2 24L16 21L7 8L20 17Z" fill="#ffd766"/><circle cx="24" cy="24" r="5" fill="#fff3d1"/>`),
  oil: icon(`<path d="M8 22H34L42 14M8 22Q8 38 21 38Q34 38 34 22M21 22V15M16 15H26M8 25Q2 26 4 32Q6 35 10 33" /><path d="M9 25H33Q32 36 21 36Q10 36 9 25Z" fill="#e0a13c" stroke="none"/>`),
};
