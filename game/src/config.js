// Comet Cove Kart Cup: shared constants and the racer roster.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOTAL_LAPS = 3;
export const TRACK_WIDTH = 168;          // road width in world units
export const KART_RADIUS = 17;
export const MAX_SPEED = 430;            // world units per second on tarmac
export const BOOST_SPEED = 610;
export const OFFROAD_FACTOR = 0.42;      // grass and sand drag
export const DRIFT_CHARGE_TIME = 0.85;   // seconds of drift for a mini-turbo
export const ITEM_RESPAWN = 6;           // seconds for an item crate to return

// Eight original racers: name, kart paint, helmet, AI pace (0..1) and line offset taste.
export const RACERS = [
  { name: 'YOU',   paint: '#e63b2e', trim: '#ffd23f', helmet: '#ffffff', pace: 1.00, line: 0 },
  { name: 'Mira',  paint: '#2e9be6', trim: '#ffffff', helmet: '#ff8ac2', pace: 0.985, line: -34 },
  { name: 'Tako',  paint: '#8e44ad', trim: '#f7dc6f', helmet: '#2ecc71', pace: 0.972, line: 30 },
  { name: 'Pesto', paint: '#27ae60', trim: '#fef9e7', helmet: '#f39c12', pace: 0.960, line: -18 },
  { name: 'Bibi',  paint: '#f39c12', trim: '#7d3c0a', helmet: '#2e9be6', pace: 0.950, line: 42 },
  { name: 'Noor',  paint: '#16a085', trim: '#fdebd0', helmet: '#e63b2e', pace: 0.940, line: -44 },
  { name: 'Gus',   paint: '#7f8c8d', trim: '#f1c40f', helmet: '#34495e', pace: 0.928, line: 14 },
  { name: 'Lulu',  paint: '#ff6b9d', trim: '#6c3483', helmet: '#aef1ff', pace: 0.915, line: -8 },
];

// Items a crate can grant. Weights shift with race position for comebacks:
// trailing racers draw stronger tools, leaders mostly get defence.
export const ITEMS = {
  chili:  { label: 'Chili Boost',  icon: '»', color: '#e63b2e', blurb: 'A fiery surge of speed.' },
  bubble: { label: 'Bubble Guard', icon: '○', color: '#5dade2', blurb: 'Blocks one hit.' },
  slick:  { label: 'Ink Slick',    icon: '●', color: '#2c3e50', blurb: 'Drop it behind you.' },
  comet:  { label: 'Comet Star',   icon: '★',  color: '#f5b041', blurb: 'Homes in on the kart ahead.' },
  magnet: { label: 'Tide Magnet',  icon: 'U', color: '#af7ac5', blurb: 'Yanks you toward the leader.' },
};

export function itemWeights(place, fieldSize) {
  const back = (place - 1) / Math.max(1, fieldSize - 1); // 0 leader .. 1 last
  return [
    ['chili', 34 - back * 8],
    ['bubble', 30 - back * 20],
    ['slick', 26 - back * 14],
    ['comet', 6 + back * 26],
    ['magnet', 4 + back * 30],
  ];
}

export function formatTime(seconds) {
  if (!isFinite(seconds) || seconds == null) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}
