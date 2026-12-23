// The Comet Cove circuit: a closed spline through a seaside village,
// sampled into points with tangents, plus crates, boost pads and scenery.
import { TRACK_WIDTH } from './config.js';

// Control points of the racing line (world units). The loop runs clockwise:
// start straight, lighthouse hairpin, harbour esses, orchard sweep,
// the cove bridge, then a fast downhill back to the grid.
const CONTROL = [
  [0, 900], [520, 900], [980, 860], [1330, 700], [1420, 420],
  [1280, 190], [980, 90], [760, 210], [620, 430], [700, 650],
  [520, 800], [300, 760], [190, 540], [260, 300], [90, 120],
  [-260, 60], [-560, 190], [-640, 470], [-500, 760], [-260, 900],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const samples = [];
  const per = 26;
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / per);
      samples.push({ x, y, tx: 0, ty: 0, dist: 0 });
    }
  }
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    a.tx = dx / d; a.ty = dy / d;
    a.dist = length;
    length += d;
  }
  return { samples, length, width: TRACK_WIDTH };
}

// Nearest sample index to a point, searching around a hint for speed.
export function nearestIndex(track, x, y, hint = 0) {
  const n = track.samples.length;
  let best = hint, bestD = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = ((hint + k) % n + n) % n;
    const s = track.samples[i];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

export function distanceToRoad(track, x, y, hint) {
  const s = track.samples[nearestIndex(track, x, y, hint)];
  return Math.hypot(s.x - x, s.y - y);
}

// Point at a fraction of the lap, offset sideways from the racing line.
export function pointAt(track, frac, side = 0) {
  const n = track.samples.length;
  const f = ((frac % 1) + 1) % 1;
  const i = Math.floor(f * n) % n;
  const s = track.samples[i];
  return { x: s.x - s.ty * side, y: s.y + s.tx * side, tx: s.tx, ty: s.ty, index: i };
}

// Item crate rows across the road at these lap fractions.
export const CRATE_ROWS = [0.06, 0.24, 0.43, 0.62, 0.81];
export const CRATE_SIDES = [-52, 0, 52];

// Boost pads: two on the racing line, one guarding the orchard shortcut.
export const BOOST_PADS = [
  { frac: 0.155, side: 0 },
  { frac: 0.545, side: -30 },
  { frac: 0.705, side: 58 },
];

// The shortcut: a sandy cut across the orchard loop (frac ~0.50-0.58).
// It is off-road (slow) unless you hit its boost pad cleanly.
export const SHORTCUT = { fromFrac: 0.495, toFrac: 0.585 };

// Deterministic scenery placement, kept clear of the road.
export function buildScenery(track) {
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const items = [];
  const kinds = ['pine', 'pine', 'palm', 'house', 'rock', 'flowers', 'lamp'];
  for (let i = 0; i < 260; i++) {
    const x = -950 + rnd() * 2900;
    const y = -260 + rnd() * 1500;
    let clear = true;
    for (let j = 0; j < track.samples.length; j += 4) {
      const s = track.samples[j];
      if ((s.x - x) ** 2 + (s.y - y) ** 2 < 150 ** 2) { clear = false; break; }
    }
    if (clear) items.push({ kind: kinds[i % kinds.length], x, y, s: 0.8 + rnd() * 0.7, hue: rnd() });
  }
  // Landmarks at fixed, photogenic spots.
  items.push({ kind: 'lighthouse', x: 1560, y: 300, s: 1, hue: 0 });
  items.push({ kind: 'grandstand', x: 260, y: 1090, s: 1, hue: 0 });
  items.push({ kind: 'arch', x: 0, y: 900, s: 1, hue: 0 });
  return items;
}

export const WORLD = { minX: -1050, minY: -340, maxX: 2050, maxY: 1300 };
