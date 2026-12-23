// Kart physics, drifting, race progress and the AI drivers.
import { MAX_SPEED, BOOST_SPEED, OFFROAD_FACTOR, DRIFT_CHARGE_TIME, KART_RADIUS } from './config.js';
import { nearestIndex, pointAt } from './track.js';

export function makeKart(def, index, track) {
  // Two-column starting grid just behind the start line (frac 0).
  const row = Math.floor(index / 2);
  const side = index % 2 === 0 ? -42 : 42;
  const p = pointAt(track, 1 - (row * 86 + 76) / track.length, side);
  return {
    def, index,
    x: p.x, y: p.y,
    angle: Math.atan2(p.ty, p.tx),
    vx: 0, vy: 0,
    speed: 0,
    sample: p.index,
    progress: -(row * 86 + 76),   // unwrapped distance along the lap
    lap: 1,
    place: index + 1,
    item: null,
    shield: 0,
    boost: 0,
    spin: 0,
    drifting: 0,        // -1 / 0 / +1 drift direction
    driftCharge: 0,
    offroad: false,
    finished: false,
    finishTime: null,
    lapStart: 0,
    bestLap: null,
    aiWobble: Math.random() * Math.PI * 2,
    aiItemTimer: 4 + Math.random() * 7,
    squash: 0,
  };
}

function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

// Advance one kart. ctrl = {steer -1..1, throttle -1..1, drift bool}.
export function stepKart(kart, ctrl, dt, track, events) {
  const n = track.samples.length;
  kart.sample = nearestIndex(track, kart.x, kart.y, kart.sample);
  const centre = track.samples[kart.sample];
  const roadDist = Math.hypot(centre.x - kart.x, centre.y - kart.y);
  kart.offroad = roadDist > track.width / 2;

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += dt * 11;
    kart.speed *= Math.max(0, 1 - dt * 3.2);
    ctrl = { steer: 0, throttle: 0, drift: false };
    if (kart.spin <= 0) {
      kart.angle = Math.atan2(centre.ty, centre.tx);
      kart.drifting = 0;
      kart.driftCharge = 0;
    }
  }

  const topSpeed = (kart.boost > 0 ? BOOST_SPEED : MAX_SPEED) *
    (kart.offroad && kart.boost <= 0 ? OFFROAD_FACTOR : 1);
  if (kart.boost > 0) kart.boost -= dt;
  if (kart.shield > 0) kart.shield -= dt;

  // Drift: hold drift while steering at speed to charge a mini-turbo.
  const wantDrift = ctrl.drift && Math.abs(ctrl.steer) > 0.1 && kart.speed > 190 && kart.spin <= 0;
  if (wantDrift && kart.drifting === 0) kart.drifting = Math.sign(ctrl.steer);
  if (kart.drifting !== 0) {
    if (!ctrl.drift || kart.speed < 120) {
      if (kart.driftCharge >= DRIFT_CHARGE_TIME) {
        kart.boost = Math.max(kart.boost, 0.85);
        events.push({ type: 'driftBoost', kart });
      }
      kart.drifting = 0;
      kart.driftCharge = 0;
    } else {
      kart.driftCharge += dt;
    }
  }

  const turnRate = kart.drifting !== 0 ? 2.65 : 2.05;
  const grip = Math.min(1, Math.abs(kart.speed) / 150);
  kart.angle += ctrl.steer * turnRate * grip * dt * (kart.speed < 0 ? -1 : 1);

  if (ctrl.throttle > 0) kart.speed += 340 * dt * (1 - kart.speed / (topSpeed * 1.25));
  else if (ctrl.throttle < 0) kart.speed -= (kart.speed > 10 ? 520 : 190) * dt;
  else kart.speed -= kart.speed * 0.55 * dt;
  kart.speed -= kart.speed * (kart.offroad ? 0.9 : 0.12) * dt;
  kart.speed = Math.max(-130, Math.min(topSpeed, kart.speed));

  // Velocity blends toward the kart's nose; drifting keeps a slide angle.
  const slide = kart.drifting !== 0 ? kart.drifting * 0.42 : 0;
  const heading = kart.angle + slide;
  const targetVx = Math.cos(heading) * kart.speed;
  const targetVy = Math.sin(heading) * kart.speed;
  const blend = kart.drifting !== 0 ? 3.2 : 7.5;
  kart.vx += (targetVx - kart.vx) * Math.min(1, blend * dt);
  kart.vy += (targetVy - kart.vy) * Math.min(1, blend * dt);
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.squash = Math.max(0, kart.squash - dt * 4);

  // Unwrapped progress along the centreline drives laps and places.
  const before = kart.sample;
  kart.sample = nearestIndex(track, kart.x, kart.y, kart.sample);
  let delta = kart.sample - before;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  kart.progress += delta * (track.length / n);
}

// Soft kart-on-kart bumps: nobody passes through anybody.
export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = KART_RADIUS * 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const faster = Math.abs(a.speed) > Math.abs(b.speed) ? a : b;
        const slower = faster === a ? b : a;
        slower.speed += (faster.speed - slower.speed) * 0.25;
        a.squash = b.squash = 1;
      }
    }
  }
}

// AI: chase a lookahead point on its own line, brake for curvature,
// drift the hairpins, and rubber-band gently so the pack stays a race.
export function aiControls(kart, track, playerProgress, dt) {
  const n = track.samples.length;
  const look = Math.floor(14 + Math.abs(kart.speed) / 16);
  const targetIndex = (kart.sample + look) % n;
  const s = track.samples[targetIndex];
  kart.aiWobble += dt * 0.35;
  const side = kart.def.line + Math.sin(kart.aiWobble) * 16;
  const tx = s.x - s.ty * side;
  const ty = s.y + s.tx * side;
  const wanted = Math.atan2(ty - kart.y, tx - kart.x);
  let diff = (wanted - kart.angle) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;

  // Curvature ahead: how much the tangent turns over the next stretch.
  const ahead = track.samples[(kart.sample + 34) % n];
  const here = track.samples[kart.sample];
  const bend = Math.abs(Math.atan2(ahead.ty, ahead.tx) - Math.atan2(here.ty, here.tx));
  const bendNorm = Math.min(bend, Math.PI * 2 - bend);

  const gap = playerProgress - kart.progress;
  const rubber = Math.max(0.93, Math.min(1.07, 1 + gap / 9000));
  const pace = kart.def.pace * rubber;
  const cornerSpeed = MAX_SPEED * pace * (bendNorm > 0.85 ? 0.52 : bendNorm > 0.5 ? 0.72 : 1);
  const throttle = kart.speed < cornerSpeed ? 1 : kart.speed > cornerSpeed + 60 ? -0.4 : 0.25;
  return {
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    throttle,
    drift: bendNorm > 0.8 && kart.speed > 240 && Math.abs(diff) > 0.25,
  };
}

export { angleLerp };
