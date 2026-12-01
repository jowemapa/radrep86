// =============================================================
// ROAD TO LEGEND — XP, ranks, achievements, emblems, Neon Highway.
// All numbers are derived from completion history, so XP can never be
// awarded twice and missed workouts never remove anything.
// =============================================================
import { RANKS, ACHIEVEMENTS, XP_PER_WORKOUT } from './data.js';
import { today, streaks, hadComeback, hasPerfectWeek, slotsUntil, addDays, weekInfo } from './schedule.js';

export function rankFor(total) {
  let i = 0;
  RANKS.forEach((r, j) => { if (total >= r.min) i = j; });
  return i;
}

export function computeStats(state, t = today()) {
  const comps = state.completions;
  const dates = Object.keys(comps).sort();
  const total = dates.length;
  const rankIdx = rankFor(total);
  const rank = RANKS[rankIdx];
  const next = RANKS[rankIdx + 1] || null;
  const frac = next ? (total - rank.min) / (next.min - rank.min) : 1;
  const st = streaks(state, t);
  const month = t.slice(0, 7);
  const thisMonth = dates.filter((d) => d.startsWith(month)).length;
  const pastSlots = slotsUntil(state, addDays(t, -1)).length + (comps[t] ? 1 : 0);
  const pct = pastSlots ? Math.round((total / pastSlots) * 100) : 0;
  let totalSec = 0, untimed = 0, legs = 0;
  for (const d of dates) { const c = comps[d]; if (c.sec) totalSec += c.sec; else untimed++; if (c.legs) legs++; }
  const unlocked = {
    first_blood: total >= 1, high_five: total >= 5, double_digits: total >= 10,
    perfect_week: hasPerfectWeek(state, t), no_quit: st.longest >= 20, level_up: total >= 25,
    half_century: total >= 50, century_club: total >= 100, comeback: hadComeback(state, t), leg_day: legs >= 25,
  };
  return {
    total, xp: total * XP_PER_WORKOUT, rankIdx, rank, next, frac: Math.min(1, frac),
    toNext: next ? next.min - total : 0, streak: st.current, longest: st.longest,
    thisMonth, pct: Math.min(100, pct), pastSlots, totalSec, untimed, legs, unlocked,
    week: weekInfo(state, t),
  };
}

/** Records first-unlock dates; returns achievements that are new since last sync. */
export function syncAchievements(state, stats) {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (stats.unlocked[a.id] && !state.achievements[a.id]) { state.achievements[a.id] = today(); fresh.push(a); }
    if (!stats.unlocked[a.id] && state.achievements[a.id]) delete state.achievements[a.id]; // e.g. undone by mistake-undo
  }
  return fresh;
}

export const fmtDuration = (sec) => {
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h ? `${h}h ${m}m` : sec > 0 && sec < 60 ? '<1m' : `${m}m`;
};

// ---------------------------------------------------------------
// Chrome rank emblems (original SVG)
// ---------------------------------------------------------------
let gid = 0;
const chromeDefs = (id, color) => `
  <linearGradient id="ch${id}" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FFFFFF"/><stop offset="0.35" stop-color="#C9CFEA"/>
    <stop offset="0.5" stop-color="#4B3F7A"/><stop offset="0.52" stop-color="#E9D9FF"/>
    <stop offset="0.8" stop-color="${color}"/><stop offset="1" stop-color="#2A1B4D"/>
  </linearGradient>
  <linearGradient id="pl${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A1650"/><stop offset="1" stop-color="#0B0716"/></linearGradient>
  <filter id="gl${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

const SHIELD = 'M50 6 L88 18 L84 62 Q78 84 50 96 Q22 84 16 62 L12 18 Z';
const SHIELD_IN = 'M50 15 L79 24 L76 60 Q71 77 50 87 Q29 77 24 60 L21 24 Z';

function chevrons(n, color) {
  let s = '';
  for (let i = 0; i < n; i++) { const y = 58 - i * 11; s += `<path d="M32 ${y} L50 ${y - 9} L68 ${y} L68 ${y + 6} L50 ${y - 3} L32 ${y + 6} Z" fill="${color}"/>`; }
  return s;
}
const SYMBOLS = {
  bolt: (c) => `<path d="M55 26 L38 56 L49 56 L44 78 L63 46 L52 46 Z" fill="${c}"/>`,
  dumbbell: (c) => `<g fill="${c}"><rect x="34" y="47" width="32" height="6" rx="2"/><rect x="28" y="38" width="8" height="24" rx="2"/><rect x="64" y="38" width="8" height="24" rx="2"/><rect x="23" y="42" width="5" height="16" rx="2"/><rect x="72" y="42" width="5" height="16" rx="2"/></g>`,
  star: (c) => `<path d="M50 26 L56 43 L74 43 L60 54 L65 72 L50 61 L35 72 L40 54 L26 43 L44 43 Z" fill="${c}"/>`,
  crown: (c) => `<path d="M28 66 L26 36 L39 48 L50 30 L61 48 L74 36 L72 66 Z" fill="${c}"/><rect x="28" y="68" width="44" height="6" rx="1" fill="${c}"/>`,
  infinity: (c) => `<path d="M50 52 C42 38 26 40 26 52 C26 64 42 66 50 52 C58 38 74 40 74 52 C74 64 58 66 50 52 Z" fill="none" stroke="${c}" stroke-width="6"/><path d="M50 22 L54 32 L50 30 L46 32 Z M50 82 L54 72 L50 74 L46 72 Z" fill="${c}"/>`,
};

export function emblemSVG(idx, size = 96) {
  const r = RANKS[idx];
  const id = ++gid;
  const c = r.color;
  const parts = [];
  // wings for Warrior+
  if (idx >= 5) {
    for (const side of [-1, 1]) {
      const tf = side < 0 ? '' : 'transform="translate(100 0) scale(-1 1)"';
      parts.push(`<g ${tf}><path d="M14 30 L-8 22 L-4 32 L-14 30 L-6 40 L-16 42 L-4 50 L-12 56 L6 58 Z" fill="url(#ch${id})" stroke="${c}" stroke-width="1.2" transform="translate(4 4)"/></g>`);
    }
  }
  // rays for Immortal
  if (idx >= 8) {
    let rays = '';
    for (let i = 0; i < 16; i++) rays += `<line x1="50" y1="50" x2="${50 + 58 * Math.cos((i * Math.PI) / 8)}" y2="${50 + 58 * Math.sin((i * Math.PI) / 8)}" stroke="${r.accent}" stroke-width="1.4" opacity=".55"/>`;
    parts.unshift(`<g filter="url(#gl${id})">${rays}</g>`);
  }
  // laurels for Champion+
  if (idx >= 6) {
    let leaves = '';
    for (let i = 0; i < 6; i++) {
      const a = 2.3 + i * 0.28;
      const x = 50 + 46 * Math.cos(a), y = 54 + 46 * Math.sin(a);
      leaves += `<ellipse cx="${x}" cy="${y}" rx="6" ry="2.6" transform="rotate(${(a * 180) / Math.PI + 70} ${x} ${y})" fill="${c}"/>`;
      leaves += `<ellipse cx="${100 - x}" cy="${y}" rx="6" ry="2.6" transform="rotate(${-((a * 180) / Math.PI + 70)} ${100 - x} ${y})" fill="${c}"/>`;
    }
    parts.push(`<g opacity=".9">${leaves}</g>`);
  }
  const base = idx === 0
    ? `<circle cx="50" cy="52" r="40" fill="url(#ch${id})"/><circle cx="50" cy="52" r="32" fill="url(#pl${id})" stroke="${c}" stroke-width="1.5"/>`
    : `<path d="${SHIELD}" fill="url(#ch${id})"/><path d="${SHIELD_IN}" fill="url(#pl${id})" stroke="${c}" stroke-width="1.5"/>`;
  parts.push(base);
  let sym = '';
  if (idx === 0) sym = chevrons(1, c);
  else if (idx <= 2) sym = chevrons(idx + 1, c);
  else if (idx === 3) sym = SYMBOLS.bolt(c);
  else if (idx === 4) sym = SYMBOLS.dumbbell(c);
  else if (idx === 5) sym = SYMBOLS.dumbbell(c) + `<path d="M36 74 L50 66 L64 74 L64 79 L50 71 L36 79 Z" fill="${c}"/>`;
  else if (idx === 6) sym = SYMBOLS.star(c);
  else if (idx === 7) sym = SYMBOLS.crown(c);
  else sym = SYMBOLS.infinity(c);
  parts.push(`<g filter="url(#gl${id})">${sym}</g>`);
  return `<svg class="emblem" width="${size}" height="${size}" viewBox="-12 -8 124 116" role="img" aria-label="${r.name} emblem" xmlns="http://www.w3.org/2000/svg"><defs>${chromeDefs(id, c)}</defs>${parts.join('')}</svg>`;
}

// ---------------------------------------------------------------
// Pixel-art achievement badges
// ---------------------------------------------------------------
const PIX = {
  sword: ['.......##', '......###', '.....###.', '....###..', '#..###...', '.####....', '..##.....', '.#.##....', '#...#....'],
  hand: ['..#.#.#..', '..#.#.#.#', '..#.#.#.#', '#.#######', '##.######', '.########', '..######.', '..######.', '...####..'],
  ten: ['.........', '.#...##..', '##..#..#.', '.#..#..#.', '.#..#..#.', '.#..#..#.', '.#..#..#.', '###..##..', '.........'],
  star: ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.', '.#.....#.'],
  flame: ['....#....', '...##....', '...###...', '..####.#.', '.##.####.', '.#..#.##.', '##..#..##', '##.....##', '.#######.'],
  arrow: ['....#....', '...###...', '..#####..', '.#######.', '#########', '...###...', '...###...', '...###...', '...###...'],
  fifty: ['.........', '####..##.', '#....#..#', '###..#..#', '...#.#..#', '...#.#..#', '#..#.#..#', '.##...##.', '.........'],
  crown: ['.........', '#...#...#', '##.###.##', '#########', '#########', '#.#.#.#.#', '#########', '#########', '.........'],
  heart: ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....', '.........'],
  boot: ['..####...', '..####...', '..####...', '..####...', '..#####..', '..######.', '#########', '#########', '.........'],
};

export function badgeSVG(a, unlocked, size = 72) {
  const id = ++gid;
  const map = PIX[a.icon] || PIX.star;
  const c = unlocked ? a.color : '#4A4268';
  let px = '';
  map.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') px += `<rect x="${32 + x * 4}" y="${32 + y * 4}" width="4" height="4"/>`; }));
  const oct = 'M30 4 L70 4 L96 30 L96 70 L70 96 L30 96 L4 70 L4 30 Z';
  const octIn = 'M33 12 L67 12 L88 33 L88 67 L67 88 L33 88 L12 67 L12 33 Z';
  return `<svg class="badge ${unlocked ? 'on' : 'off'}" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="${a.name}${unlocked ? '' : ' (locked)'}" xmlns="http://www.w3.org/2000/svg">
  <defs>${chromeDefs(id, unlocked ? a.color : '#3a3358')}</defs>
  <path d="${oct}" fill="${unlocked ? `url(#ch${id})` : '#1E1836'}" stroke="${unlocked ? a.color : '#3B335A'}" stroke-width="2"/>
  <path d="${octIn}" fill="url(#pl${id})" stroke="${c}" stroke-width="1.2" opacity=".95"/>
  <g fill="${c}" ${unlocked ? `filter="url(#gl${id})"` : ''}>${unlocked ? px : '<rect x="44" y="40" width="12" height="4"/><rect x="40" y="44" width="4" height="10"/><rect x="56" y="44" width="4" height="10"/><rect x="38" y="52" width="24" height="18" rx="1"/>'}</g>
</svg>`;
}

// ---------------------------------------------------------------
// THE NEON HIGHWAY — scenery unlocks with real completions
// ---------------------------------------------------------------
export function highwaySVG(total, { animate = true } = {}) {
  const W = 360, H = 220, HZ = 118, CX = 180;
  const L = rankFor(total);
  const cur = RANKS[L], nxt = RANKS[L + 1];
  const frac = nxt ? (total - cur.min) / (nxt.min - cur.min) : 1;
  const id = ++gid;
  const yAt = (z) => HZ + (H - HZ) * (1 - z) ** 2.2; // z: 0 near → 1 horizon
  const hwAt = (y) => 5 + ((y - HZ) / (H - HZ)) * 165;
  const o = [];

  o.push(`<defs>
    <linearGradient id="sky${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07040F"/><stop offset=".55" stop-color="#1B0B3A"/><stop offset="1" stop-color="${L >= 1 ? '#5B1260' : '#2A1446'}"/></linearGradient>
    <linearGradient id="sun${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L >= 1 ? '#FFE600' : '#8A6E3C'}"/><stop offset=".55" stop-color="${L >= 1 ? '#FF783C' : '#6B3D3A'}"/><stop offset="1" stop-color="${L >= 1 ? '#FF2D95' : '#4B2148'}"/></linearGradient>
    <linearGradient id="grd${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1A0833"/><stop offset="1" stop-color="#0A0614"/></linearGradient>
    <clipPath id="sc${id}"><rect x="0" y="0" width="${W}" height="${HZ}"/></clipPath>
    <filter id="hg${id}" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>`);
  o.push(`<rect width="${W}" height="${HZ}" fill="url(#sky${id})"/>`);

  // stars (Warrior+)
  if (L >= 5) {
    let s = '';
    for (let i = 0; i < 40; i++) { const x = (i * 97) % W, y = (i * 53) % (HZ - 30); s += `<circle cx="${x}" cy="${y + 4}" r="${i % 5 === 0 ? 1.3 : 0.7}" fill="#F5F5FF" opacity="${0.4 + (i % 3) * 0.2}"/>`; }
    o.push(`<g class="hw-stars">${s}</g>`);
  }
  // aurora (Immortal)
  if (L >= 8) o.push(`<path d="M0 40 Q90 10 180 34 T360 22 L360 60 Q270 44 180 66 T0 70 Z" fill="#00F5FF" opacity=".16" filter="url(#hg${id})"/><path d="M0 60 Q120 34 200 56 T360 46 L360 72 Q260 62 180 80 T0 86 Z" fill="#8B5CF6" opacity=".18"/>`);

  // sun
  const sunR = L >= 7 ? 62 : 52;
  o.push(`<g clip-path="url(#sc${id})"><circle cx="${CX}" cy="${HZ}" r="${sunR}" fill="url(#sun${id})" ${L >= 1 ? `filter="url(#hg${id})"` : ''}/>`);
  for (let i = 0; i < 6; i++) { const y = HZ - 6 - i * 8; o.push(`<rect x="${CX - sunR}" y="${y}" width="${sunR * 2}" height="${2 + (5 - i) * 0.7}" fill="#1B0B3A"/>`); }
  o.push('</g>');
  if (L >= 7) o.push(`<circle cx="${CX}" cy="${HZ}" r="${sunR + 10}" fill="none" stroke="#FFE600" stroke-width="1" opacity=".5"/><circle cx="${CX}" cy="${HZ}" r="${sunR + 20}" fill="none" stroke="#FF2D95" stroke-width="1" opacity=".35"/>`);

  // mountains — dark until Powerhouse, then wireframe neon
  const mtn = (pts, stroke) => `<polygon points="${pts}" fill="#120726" stroke="${stroke}" stroke-width="${L >= 3 ? 1.4 : 0.6}" ${L >= 3 ? `filter="url(#hg${id})"` : ''}/>`;
  const mc = L >= 3 ? '#FF2D95' : '#3A2A5C';
  o.push(mtn(`0,${HZ} 0,86 30,70 58,92 86,62 118,96 140,${HZ}`, mc));
  o.push(mtn(`220,${HZ} 246,90 276,64 300,88 328,72 360,90 360,${HZ}`, L >= 3 ? '#8B5CF6' : '#3A2A5C'));
  if (L >= 3) o.push(`<g stroke="#FF2D95" stroke-width=".6" opacity=".5"><line x1="30" y1="70" x2="44" y2="${HZ}"/><line x1="86" y1="62" x2="78" y2="${HZ}"/><line x1="276" y1="64" x2="270" y2="${HZ}"/><line x1="328" y1="72" x2="336" y2="${HZ}"/></g>`);

  // city skyline (Heavy Hitter+)
  if (L >= 4) {
    let b = '';
    const blds = [[132, 22], [140, 34], [150, 18], [158, 40], [166, 28], [196, 30], [204, 44], [214, 24], [222, 36]];
    blds.forEach(([x, h], i) => {
      b += `<rect x="${x}" y="${HZ - h}" width="8" height="${h}" fill="#0E0820" stroke="${i % 2 ? '#00F5FF' : '#8B5CF6'}" stroke-width=".7"/>`;
      for (let wy = HZ - h + 4; wy < HZ - 3; wy += 6) b += `<rect x="${x + 2}" y="${wy}" width="1.6" height="1.6" fill="#FFE600" opacity=".8"/><rect x="${x + 5}" y="${wy + 2}" width="1.6" height="1.6" fill="#FFE600" opacity=".5"/>`;
    });
    o.push(`<g>${b}</g>`);
  }
  // lasers (Legend+)
  if (L >= 7) o.push(`<g opacity=".55" filter="url(#hg${id})"><line x1="${CX}" y1="${HZ}" x2="10" y2="0" stroke="#00F5FF" stroke-width="1"/><line x1="${CX}" y1="${HZ}" x2="350" y2="0" stroke="#FF2D95" stroke-width="1"/><line x1="${CX}" y1="${HZ}" x2="110" y2="0" stroke="#8B5CF6" stroke-width=".8"/><line x1="${CX}" y1="${HZ}" x2="250" y2="0" stroke="#8B5CF6" stroke-width=".8"/></g>`);

  // ground + grid
  o.push(`<rect y="${HZ}" width="${W}" height="${H - HZ}" fill="url(#grd${id})"/>`);
  const gridC = L >= 1 ? '#8B5CF6' : '#3A2A5C';
  let g = '';
  for (let i = 1; i <= 9; i++) { const y = yAt(i / 10); g += `<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`; }
  for (let i = -10; i <= 10; i++) g += `<line x1="${CX + i * 6}" y1="${HZ}" x2="${CX + i * 70}" y2="${H}"/>`;
  o.push(`<g stroke="${gridC}" stroke-width=".6" opacity="${L >= 1 ? 0.55 : 0.35}">${g}</g>`);

  // road
  o.push(`<polygon points="${CX - 5},${HZ} ${CX + 5},${HZ} ${CX + 170},${H} ${CX - 170},${H}" fill="#0B0617"/>`);
  const edge = L >= 1 ? '#00F5FF' : '#2E5C66';
  o.push(`<g stroke="${edge}" stroke-width="1.6" ${L >= 1 ? `filter="url(#hg${id})"` : ''}><line x1="${CX - 5}" y1="${HZ}" x2="${CX - 170}" y2="${H}"/><line x1="${CX + 5}" y1="${HZ}" x2="${CX + 170}" y2="${H}"/></g>`);
  // center dashes in perspective
  let dash = '';
  for (let i = 0; i < 12; i++) {
    const z1 = i / 12, z2 = (i + 0.5) / 12;
    const y1 = yAt(z1), y2 = yAt(z2), w1 = hwAt(y1) * 0.025, w2 = hwAt(y2) * 0.025;
    dash += `<polygon points="${CX - w1},${y1} ${CX + w1},${y1} ${CX + w2},${y2} ${CX - w2},${y2}"/>`;
  }
  o.push(`<g fill="${L >= 1 ? '#FFE600' : '#5A5233'}" class="${animate ? 'hw-dash' : ''}">${dash}</g>`);

  // reflector posts: light up as you approach the next checkpoint
  const N = 10;
  const lit = Math.round(frac * N);
  let posts = '';
  for (let i = 0; i < N; i++) {
    const z = 0.08 + (i / N) * 0.88;
    const y = yAt(z), hw = hwAt(y) + 6 + (1 - z) * 10, ph = 2 + (1 - z) * 12;
    const on = i < lit;
    const col = on ? (i % 2 ? '#FF2D95' : '#00F5FF') : '#2B2347';
    for (const s of [-1, 1]) posts += `<rect x="${CX + s * hw - 1}" y="${y - ph}" width="${Math.max(1.2, 3 * (1 - z))}" height="${ph}" fill="${col}" ${on ? `filter="url(#hg${id})"` : ''}/>`;
  }
  o.push(`<g>${posts}</g>`);

  // palm trees (Challenger+)
  if (L >= 2) {
    const palm = (x, y, s, flip) => `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})" fill="#0A0414" stroke="#FF2D95" stroke-width="${1.2 / s}"><path d="M0 0 Q4 -30 2 -60" fill="none" stroke-width="${3 / s}"/><path d="M2 -60 Q-18 -66 -30 -52 Q-14 -60 2 -58 Z"/><path d="M2 -60 Q22 -68 34 -52 Q18 -60 2 -58 Z"/><path d="M2 -60 Q-6 -78 -22 -80 Q-6 -70 2 -58 Z"/><path d="M2 -60 Q14 -80 30 -78 Q12 -70 2 -58 Z"/></g>`;
    o.push(palm(34, 196, 1, false) + palm(326, 196, 1, true) + palm(92, 150, 0.45, false) + palm(268, 150, 0.45, true));
  }

  // neon arch gate (Champion+)
  if (L >= 6) {
    const y = yAt(0.72), hw = hwAt(y) + 12;
    o.push(`<g filter="url(#hg${id})" fill="none" stroke="#FFE600" stroke-width="1.6"><path d="M${CX - hw} ${y} L${CX - hw} ${y - 26} Q${CX} ${y - 44} ${CX + hw} ${y - 26} L${CX + hw} ${y}"/></g><text x="${CX}" y="${y - 31}" text-anchor="middle" font-size="6" font-family="Orbitron, sans-serif" font-weight="800" fill="#FFE600" letter-spacing="1">LEGEND ROAD</text>`);
  }

  // checkpoint sign for next rank, approaching as you train
  if (nxt) {
    const z = Math.max(0.12, 0.9 - frac * 0.78);
    const y = yAt(z), hw = hwAt(y), s = 0.35 + (1 - z) * 0.9;
    const x = CX + hw + 14 * s;
    o.push(`<g transform="translate(${x} ${y}) scale(${s})"><rect x="-1.5" y="-30" width="3" height="30" fill="#5B4D86"/><rect x="-30" y="-58" width="60" height="30" rx="3" fill="#0B0617" stroke="${nxt.color}" stroke-width="2" filter="url(#hg${id})"/><text x="0" y="-46" text-anchor="middle" font-size="7" font-family="Orbitron, sans-serif" font-weight="700" fill="#F5F5FF">CHECKPOINT</text><text x="0" y="-35" text-anchor="middle" font-size="${Math.min(8.5, 70 / nxt.name.length).toFixed(1)}" font-family="Orbitron, sans-serif" font-weight="900" fill="${nxt.color}">${nxt.name}</text></g>`);
  }

  // the car (original rear-view wedge)
  o.push(`<g transform="translate(${CX} 205)">
    <path d="M-34 0 L-30 -14 L-18 -24 L18 -24 L30 -14 L34 0 Z" fill="#1A0F33" stroke="#8B5CF6" stroke-width="1.2"/>
    <path d="M-16 -22 L16 -22 L24 -14 L-24 -14 Z" fill="#2B1B55" stroke="#00F5FF" stroke-width=".8"/>
    <rect x="-30" y="-10" width="60" height="5" rx="1" fill="#FF2D95" ${L >= 1 ? `filter="url(#hg${id})"` : ''}/>
    <rect x="-36" y="-2" width="12" height="7" rx="1.5" fill="#05030A"/><rect x="24" y="-2" width="12" height="7" rx="1.5" fill="#05030A"/>
  </g>`);

  // HUD
  o.push(`<g font-family="Orbitron, sans-serif" font-weight="800"><text x="10" y="16" font-size="9" fill="#00F5FF">MILE ${String(total).padStart(3, '0')}</text><text x="${W - 10}" y="16" font-size="9" fill="#FFE600" text-anchor="end">${nxt ? `${nxt.min - total} TO ${nxt.name}` : 'MAX RANK'}</text></g>`);
  if (L >= 8) o.push(`<text x="${CX}" y="40" text-anchor="middle" font-family="Orbitron, sans-serif" font-weight="900" font-size="16" fill="#F5F5FF" stroke="#00F5FF" stroke-width=".6" filter="url(#hg${id})">IMMORTAL</text>`);

  return `<svg class="highway" viewBox="0 0 ${W} ${H}" role="img" aria-label="Neon Highway: ${total} workouts traveled" xmlns="http://www.w3.org/2000/svg">${o.join('')}</svg>`;
}

/** What's unlocked on the highway, for the legend under the picture. */
export const HIGHWAY_UNLOCKS = [
  { at: 0, text: 'The open road' },
  { at: 5, text: 'Neon road edges & sunset ignite' },
  { at: 10, text: 'Palm trees' },
  { at: 20, text: 'Wireframe mountains glow' },
  { at: 35, text: 'City skyline' },
  { at: 50, text: 'Starfield' },
  { at: 75, text: 'Legend Road archway' },
  { at: 100, text: 'Sun rings & laser sky' },
  { at: 150, text: 'Aurora & IMMORTAL sign' },
];
