// =============================================================
// Exercise diagrams — original neon stick figures.
// Each exercise has two key poses (a = start, b = end). The figure
// animates a → b → a. With reduced motion, pose a is drawn as a
// faint "ghost" and pose b solid, so the movement is still clear.
// Coordinates: viewBox 0 0 200 150, floor at y = 140, figure faces right.
// =============================================================

const FLOOR = 140;

// ---- prop helpers ----
const bench = (x1, x2, y) => [
  { t: 'pad', a: [x1, y], b: [x2, y] },
  { t: 'leg', a: [x1 + 10, y + 3], b: [x1 + 10, FLOOR] },
  { t: 'leg', a: [x2 - 10, y + 3], b: [x2 - 10, FLOOR] },
];
const incline = (seatA, seatB, backTop) => [
  { t: 'pad', a: seatA, b: seatB },
  { t: 'pad', a: seatA, b: backTop },
  { t: 'leg', a: [seatA[0] + 4, seatA[1] + 3], b: [seatA[0] + 4, FLOOR] },
  { t: 'leg', a: [seatB[0] - 6, seatB[1] + 3], b: [seatB[0] - 6, FLOOR] },
  { t: 'leg', a: [(seatA[0] + backTop[0]) / 2, (seatA[1] + backTop[1]) / 2], b: [(seatA[0] + backTop[0]) / 2, FLOOR] },
];
const door = (x, ay) => ({ t: 'door', x, ay });

// ---- shared poses ----
const STAND = { H: [100, 36], N: [100, 46], Hp: [100, 88], K: [102, 114], A: [100, 140], E: [101, 68], W: [102, 90] };
const P = (base, over) => ({ ...base, ...over });

const CURL_A = P(STAND, { E: [102, 68], W: [104, 90] });
const CURL_B = P(STAND, { E: [102, 68], W: [119, 53] });

const LYING_BENCH = { H: [58, 106], N: [70, 112], Hp: [114, 112], K: [136, 108], A: [142, 140] };
const ROW_BASE = { H: [150, 82], N: [140, 88], Hp: [96, 90], K: [86, 114], A: [84, 140], E2: [140, 104], W2: [141, 116], K2: [102, 115], A2: [126, 115] };
const CHEST_ROW_BASE = { H: [124, 62], N: [114, 70], Hp: [78, 106], K: [72, 126], A: [58, 140] };
const FRONT = { H: [100, 36], N: [100, 46], S: [89, 50], S2: [111, 50], Hp: [100, 88], K: [94, 114], A: [92, 140], K2: [106, 114], A2: [108, 140] };

export const FIGS = {
  db_bench: {
    props: bench(48, 150, 118), db: ['W'],
    a: P(LYING_BENCH, { E: [72, 128], W: [75, 104] }),
    b: P(LYING_BENCH, { E: [72, 92], W: [72, 70] }),
  },
  db_row: {
    props: bench(92, 172, 118), db: ['W'],
    a: P(ROW_BASE, { E: [140, 110], W: [140, 132] }),
    b: P(ROW_BASE, { E: [118, 76], W: [120, 98] }),
  },
  db_shoulder_press: {
    props: [{ t: 'pad', a: [80, 112], b: [120, 112] }, { t: 'pad', a: [80, 112], b: [74, 58] }, { t: 'leg', a: [86, 115], b: [86, FLOOR] }, { t: 'leg', a: [114, 115], b: [114, FLOOR] }],
    db: ['W'],
    a: { H: [90, 54], N: [89, 64], Hp: [87, 106], K: [114, 104], A: [116, 140], E: [99, 82], W: [98, 60] },
    b: { H: [90, 54], N: [89, 64], Hp: [87, 106], K: [114, 104], A: [116, 140], E: [96, 43], W: [95, 21] },
  },
  goblet_squat: {
    db: ['W'], dbVertical: true,
    a: P(STAND, { E: [106, 66], W: [110, 55] }),
    b: { H: [97, 60], N: [94, 70], Hp: [80, 110], K: [112, 112], A: [100, 140], E: [104, 88], W: [108, 77] },
  },
  kb_goblet_squat: {
    kb: 'W',
    a: P(STAND, { E: [106, 66], W: [110, 55] }),
    b: { H: [97, 60], N: [94, 70], Hp: [80, 110], K: [112, 112], A: [100, 140], E: [104, 88], W: [108, 77] },
  },
  band_pushdown: {
    props: [door(165, 26)], band: [163, 26],
    a: P(STAND, { E: [104, 70], W: [122, 60] }),
    b: P(STAND, { E: [104, 70], W: [110, 92] }),
  },
  dead_bug: {
    a: { H: [50, 128], N: [62, 132], Hp: [104, 132], E: [64, 112], W: [66, 90], K: [106, 106], A: [130, 106] },
    b: { H: [50, 128], N: [62, 132], Hp: [104, 132], E: [44, 131], W: [24, 133], E2: [64, 112], W2: [66, 90], K: [106, 106], A: [130, 106], K2: [130, 126], A2: [156, 133] },
  },
  band_pulldown: {
    props: [door(165, 20)], band: [163, 20],
    a: { H: [97, 56], N: [96, 66], Hp: [98, 108], K: [100, 136], A: [74, 139], E: [112, 50], W: [126, 36] },
    b: { H: [97, 56], N: [96, 66], Hp: [98, 108], K: [100, 136], A: [74, 139], E: [93, 88], W: [106, 72] },
  },
  db_incline_press: {
    props: incline([100, 118], [132, 118], [62, 88]), db: ['W'],
    a: { H: [64, 80], N: [72, 88], Hp: [104, 110], K: [128, 104], A: [134, 140], E: [70, 108], W: [80, 87] },
    b: { H: [64, 80], N: [72, 88], Hp: [104, 110], K: [128, 104], A: [134, 140], E: [80, 67], W: [87, 46] },
  },
  chest_row: {
    props: incline([70, 122], [92, 122], [120, 80]), db: ['W'],
    a: P(CHEST_ROW_BASE, { E: [118, 92], W: [120, 114] }),
    b: P(CHEST_ROW_BASE, { E: [96, 74], W: [102, 95] }),
  },
  db_rear_fly: {
    props: incline([70, 122], [92, 122], [120, 80]), db: ['W'],
    a: P(CHEST_ROW_BASE, { E: [117, 92], W: [118, 112] }),
    b: P(CHEST_ROW_BASE, { E: [122, 74], W: [128, 70] }),
  },
  db_rdl: {
    db: ['W'],
    a: P(STAND, { E: [103, 68], W: [104, 90] }),
    b: { H: [134, 72], N: [124, 77], Hp: [86, 90], K: [97, 115], A: [100, 140], E: [124, 99], W: [124, 119] },
  },
  hammer_curl: { db: ['W'], a: CURL_A, b: CURL_B },
  db_curl: { db: ['W'], a: CURL_A, b: CURL_B },
  band_curl: { band: [104, 140], a: CURL_A, b: CURL_B },
  face_pull: {
    props: [door(165, 40)], band: [163, 40],
    a: P(STAND, { E: [120, 47], W: [141, 45] }),
    b: P(STAND, { E: [90, 47], W: [104, 33] }),
  },
  plank: {
    hold: true,
    a: { H: [146, 110], N: [134, 114], Hp: [92, 124], K: [66, 130], A: [40, 137], E: [132, 138], W: [152, 138] },
    b: { H: [146, 109], N: [134, 113], Hp: [92, 122], K: [66, 130], A: [40, 137], E: [132, 138], W: [152, 138] },
  },
  pushup: {
    a: { H: [149, 99], N: [138, 104], Hp: [92, 120], K: [66, 130], A: [40, 138], E: [140, 122], W: [140, 140] },
    b: { H: [149, 122], N: [138, 127], Hp: [90, 132], K: [64, 136], A: [40, 138], E: [122, 118], W: [140, 140] },
  },
  band_row: {
    props: [door(168, 72)], band: [166, 72],
    a: P(STAND, { K: [104, 114], E: [122, 70], W: [143, 72] }),
    b: P(STAND, { K: [104, 114], E: [86, 78], W: [105, 82] }),
  },
  lateral_raise: {
    front: true, db: ['W', 'W2'],
    a: P(FRONT, { E: [85, 70], W: [83, 91], E2: [115, 70], W2: [117, 91] }),
    b: P(FRONT, { E: [69, 51], W: [48, 53], E2: [131, 51], W2: [152, 53] }),
  },
  band_lateral_raise: {
    front: true, band: [100, 140], band2: true,
    a: P(FRONT, { E: [85, 70], W: [83, 91], E2: [115, 70], W2: [117, 91] }),
    b: P(FRONT, { E: [69, 51], W: [48, 53], E2: [131, 51], W2: [152, 53] }),
  },
  split_squat: {
    db: ['W'],
    a: { H: [100, 36], N: [100, 46], Hp: [100, 88], K: [114, 112], A: [117, 140], K2: [86, 114], A2: [70, 138], E: [100, 68], W: [100, 90] },
    b: { H: [97, 56], N: [97, 66], Hp: [96, 108], K: [122, 110], A: [121, 140], K2: [90, 134], A2: [68, 138], E: [97, 88], W: [97, 110] },
  },
  reverse_lunge: {
    db: ['W'],
    a: { H: [100, 36], N: [100, 46], Hp: [100, 88], K: [102, 114], A: [100, 140], K2: [100, 114], A2: [98, 140], E: [100, 68], W: [100, 90] },
    b: { H: [102, 56], N: [102, 66], Hp: [101, 108], K: [126, 110], A: [125, 140], K2: [93, 134], A2: [72, 138], E: [102, 88], W: [102, 110] },
  },
  kb_swing: {
    kb: 'W',
    a: { H: [128, 70], N: [118, 74], Hp: [80, 92], K: [92, 116], A: [96, 140], E: [108, 96], W: [94, 112] },
    b: P(STAND, { E: [121, 55], W: [143, 55] }),
  },
  side_plank: {
    hold: true,
    a: { H: [56, 96], N: [64, 104], Hp: [104, 118], K: [132, 128], A: [160, 137], E: [64, 136], W: [84, 138], E2: [82, 104], W2: [97, 113] },
    b: { H: [56, 95], N: [64, 103], Hp: [104, 116], K: [132, 127], A: [160, 137], E: [64, 136], W: [84, 138], E2: [82, 103], W2: [97, 111] },
  },
  db_floor_press: {
    db: ['W'],
    a: { H: [52, 128], N: [64, 132], Hp: [108, 133], K: [130, 110], A: [146, 139], E: [67, 139], W: [71, 117] },
    b: { H: [52, 128], N: [64, 132], Hp: [108, 133], K: [130, 110], A: [146, 139], E: [68, 110], W: [68, 88] },
  },
  band_chest_press: {
    props: [door(32, 70)], band: [34, 70],
    a: { H: [100, 36], N: [100, 46], Hp: [100, 88], K: [110, 114], A: [114, 140], K2: [92, 114], A2: [80, 140], E: [86, 72], W: [104, 64] },
    b: { H: [101, 36], N: [101, 46], Hp: [100, 88], K: [110, 114], A: [114, 140], K2: [92, 114], A2: [80, 140], E: [122, 62], W: [144, 62] },
  },
  band_shoulder_press: {
    band: [100, 140],
    a: P(STAND, { H: [100, 40], N: [100, 50], E: [107, 72], W: [107, 50] }),
    b: P(STAND, { H: [100, 40], N: [100, 50], E: [104, 29], W: [103, 8] }),
  },
  box_squat: {
    props: bench(36, 84, 112),
    a: P(STAND, { E: [112, 62], W: [132, 62] }),
    b: { H: [100, 61], N: [96, 70], Hp: [80, 106], K: [108, 110], A: [104, 140], E: [116, 72], W: [137, 72] },
  },
  db_kickback: {
    props: bench(92, 172, 118), db: ['W'],
    a: P(ROW_BASE, { E: [118, 88], W: [119, 109] }),
    b: P(ROW_BASE, { E: [118, 88], W: [97, 87] }),
  },
  band_straight_arm: {
    props: [door(168, 26)], band: [166, 26],
    a: { H: [108, 38], N: [106, 48], Hp: [98, 90], K: [102, 114], A: [100, 140], E: [124, 38], W: [142, 28] },
    b: { H: [108, 38], N: [106, 48], Hp: [98, 90], K: [102, 114], A: [100, 140], E: [111, 70], W: [114, 92] },
  },
  db_pullover: {
    props: bench(48, 150, 118), db: ['W'],
    a: P(LYING_BENCH, { E: [72, 91], W: [72, 70] }),
    b: P(LYING_BENCH, { E: [52, 102], W: [32, 98] }),
  },
  kb_deadlift: {
    kb: 'W',
    a: { H: [126, 66], N: [116, 72], Hp: [80, 96], K: [96, 116], A: [100, 140], E: [114, 95], W: [112, 117] },
    b: P(STAND, { E: [102, 68], W: [103, 90] }),
  },
  glute_bridge: {
    a: { H: [50, 128], N: [62, 132], Hp: [100, 134], K: [122, 112], A: [130, 140], E: [80, 138], W: [97, 138] },
    b: { H: [50, 128], N: [62, 130], Hp: [100, 114], K: [124, 107], A: [130, 140], E: [80, 136], W: [97, 138] },
  },
};

let uid = 0;
const pts = (p, ...keys) => keys.map((k) => p[k].join(',')).join(' ');

function resolve(pose) {
  // fill in defaults so every pose has every joint
  const p = { ...pose };
  p.S = p.S || p.N; p.S2 = p.S2 || p.N;
  p.E2 = p.E2 || p.E; p.W2 = p.W2 || p.W;
  p.K2 = p.K2 || p.K; p.A2 = p.A2 || p.A;
  return p;
}

function animAttr(attr, va, vb, dur) {
  return `<animate attributeName="${attr}" values="${va};${vb};${va}" dur="${dur}s" repeatCount="indefinite" keyTimes="0;0.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/>`;
}

function dumbbell(vertical) {
  return vertical
    ? '<g class="fx-db"><rect x="-2" y="-9" width="4" height="18" rx="1"/><rect x="-6" y="-12" width="12" height="5" rx="1.5"/><rect x="-6" y="7" width="12" height="5" rx="1.5"/></g>'
    : '<g class="fx-db"><rect x="-9" y="-2" width="18" height="4" rx="1"/><rect x="-12" y="-6" width="5" height="12" rx="1.5"/><rect x="7" y="-6" width="5" height="12" rx="1.5"/></g>';
}
const kettlebell = '<g class="fx-kb"><path d="M-5,-6 a5,5 0 0 1 10,0" fill="none" stroke-width="2.5"/><circle cx="0" cy="3" r="7"/></g>';

export function figureSVG(id, { animate = true } = {}) {
  const f = FIGS[id];
  if (!f) return '';
  const a = resolve(f.a), b = resolve(f.b);
  const dur = f.hold ? 3.2 : 2.6;
  const n = ++uid;
  const out = [];

  // floor grid
  out.push(`<line class="fx-floor" x1="6" y1="${FLOOR}" x2="194" y2="${FLOOR}"/>`);
  for (let i = 0; i < 7; i++) out.push(`<line class="fx-grid" x1="${20 + i * 27}" y1="${FLOOR + 1}" x2="${(20 + i * 27 - 100) * 1.5 + 100}" y2="150"/>`);

  // props
  (f.props || []).forEach((p) => {
    if (p.t === 'pad') out.push(`<line class="fx-pad" x1="${p.a[0]}" y1="${p.a[1]}" x2="${p.b[0]}" y2="${p.b[1]}"/>`);
    if (p.t === 'leg') out.push(`<line class="fx-benchleg" x1="${p.a[0]}" y1="${p.a[1]}" x2="${p.b[0]}" y2="${p.b[1]}"/>`);
    if (p.t === 'door') out.push(`<rect class="fx-door" x="${p.x}" y="6" width="22" height="${FLOOR - 6}" rx="1"/><circle class="fx-anchor" cx="${p.x + 1}" cy="${p.ay}" r="2.5"/>`);
  });

  const limb = (cls, keys, extra = '') => {
    const va = pts(a, ...keys), vb = pts(b, ...keys);
    if (!animate) {
      return `<polyline class="${cls} fx-ghost" points="${va}"/><polyline class="${cls}" points="${vb}" ${extra}/>`;
    }
    return `<polyline class="${cls}" points="${va}" ${extra}>${animAttr('points', va, vb, dur)}</polyline>`;
  };
  const backCls = f.front ? 'fx-body' : 'fx-body fx-back';

  // bands (drawn behind the body)
  const bandLine = (anchor, key) => {
    if (!animate) return `<line class="fx-band" x1="${anchor[0]}" y1="${anchor[1]}" x2="${b[key][0]}" y2="${b[key][1]}"/>`;
    return `<line class="fx-band" x1="${anchor[0]}" y1="${anchor[1]}" x2="${a[key][0]}" y2="${a[key][1]}">${animAttr('x2', a[key][0], b[key][0], dur)}${animAttr('y2', a[key][1], b[key][1], dur)}</line>`;
  };
  if (f.band) { out.push(bandLine(f.band, 'W')); if (f.band2) out.push(bandLine(f.band, 'W2')); }

  // back limbs
  out.push(limb(backCls, ['S2', 'E2', 'W2']));
  out.push(limb(backCls, ['Hp', 'K2', 'A2']));
  // torso + neck
  out.push(limb('fx-body', ['H', 'N', 'Hp']));
  if (f.front) out.push(limb('fx-body', ['S', 'N', 'S2']));
  // front limbs
  out.push(limb('fx-body', ['Hp', 'K', 'A']));
  out.push(limb('fx-body', ['S', 'E', 'W']));
  // head
  if (animate) {
    out.push(`<circle class="fx-head" cx="${a.H[0]}" cy="${a.H[1]}" r="8">${animAttr('cx', a.H[0], b.H[0], dur)}${animAttr('cy', a.H[1], b.H[1], dur)}</circle>`);
  } else {
    out.push(`<circle class="fx-head fx-ghost" cx="${a.H[0]}" cy="${a.H[1]}" r="8"/><circle class="fx-head" cx="${b.H[0]}" cy="${b.H[1]}" r="8"/>`);
  }

  // hand-held equipment
  const carry = (key, inner) => {
    if (!animate) return `<g transform="translate(${a[key][0]},${a[key][1]})" class="fx-ghost">${inner}</g><g transform="translate(${b[key][0]},${b[key][1]})">${inner}</g>`;
    return `<g transform="translate(${a[key][0]},${a[key][1]})"><animateTransform attributeName="transform" type="translate" values="${a[key].join(' ')};${b[key].join(' ')};${a[key].join(' ')}" dur="${dur}s" repeatCount="indefinite" keyTimes="0;0.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/>${inner}</g>`;
  };
  (f.db || []).forEach((k) => out.push(carry(k, dumbbell(f.dbVertical))));
  if (f.kb) out.push(carry(f.kb, kettlebell));

  return `<svg class="figure" viewBox="0 0 200 150" role="img" aria-label="Exercise diagram" xmlns="http://www.w3.org/2000/svg">
    <defs><filter id="fxg${n}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <g filter="url(#fxg${n})">${out.join('')}</g></svg>`;
}
