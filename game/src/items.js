// Item crates, boost pads, dropped slicks and the homing comet.
import { ITEM_RESPAWN, itemWeights } from './config.js';
import { CRATE_ROWS, CRATE_SIDES, BOOST_PADS, pointAt } from './track.js';

export function buildCrates(track) {
  const crates = [];
  for (const frac of CRATE_ROWS) {
    for (const side of CRATE_SIDES) {
      const p = pointAt(track, frac, side);
      crates.push({ x: p.x, y: p.y, timer: 0, spin: Math.random() * Math.PI });
    }
  }
  return crates;
}

export function buildPads(track) {
  return BOOST_PADS.map(({ frac, side }) => {
    const p = pointAt(track, frac, side);
    return { x: p.x, y: p.y, angle: Math.atan2(p.ty, p.tx) };
  });
}

export function rollItem(place, fieldSize) {
  const weights = itemWeights(place, fieldSize);
  const total = weights.reduce((sum, [, w]) => sum + w, 0);
  let roll = Math.random() * total;
  for (const [item, w] of weights) {
    roll -= w;
    if (roll <= 0) return item;
  }
  return 'chili';
}

// Fire the kart's held item. Mutates race state, appends events for sound/FX.
export function useItem(kart, race, events) {
  const item = kart.item;
  if (!item || kart.spin > 0) return false;
  kart.item = null;
  if (item === 'chili') {
    kart.boost = Math.max(kart.boost, 1.6);
    events.push({ type: 'boost', kart });
  } else if (item === 'bubble') {
    kart.shield = 9;
    events.push({ type: 'shield', kart });
  } else if (item === 'slick') {
    race.slicks.push({
      x: kart.x - Math.cos(kart.angle) * 34,
      y: kart.y - Math.sin(kart.angle) * 34,
      owner: kart, age: 0,
    });
    events.push({ type: 'drop', kart });
  } else if (item === 'comet') {
    const ahead = race.karts
      .filter((k) => k !== kart && !k.finished && k.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    race.comets.push({
      x: kart.x + Math.cos(kart.angle) * 30,
      y: kart.y + Math.sin(kart.angle) * 30,
      angle: kart.angle, target: ahead || null, owner: kart, life: 7,
    });
    events.push({ type: 'launch', kart });
  } else if (item === 'magnet') {
    const leader = [...race.karts].sort((a, b) => b.progress - a.progress)[0];
    if (leader && leader !== kart) {
      kart.boost = Math.max(kart.boost, 2.4);
      kart.magnet = 2.4;
      events.push({ type: 'magnet', kart });
    } else {
      kart.boost = Math.max(kart.boost, 1.2);
      events.push({ type: 'boost', kart });
    }
  }
  return true;
}

function hitKart(kart, events, source) {
  if (kart.shield > 0) {
    kart.shield = 0;
    events.push({ type: 'shieldPop', kart, source });
    return;
  }
  if (kart.spin <= 0 && !kart.finished) {
    kart.spin = 1.15;
    kart.boost = 0;
    events.push({ type: 'spin', kart, source });
  }
}

// Per-frame item world: crate pickups, pads, slicks, comets, magnet pull.
export function stepItems(race, dt, events) {
  for (const crate of race.crates) {
    crate.spin += dt * 2.4;
    if (crate.timer > 0) { crate.timer -= dt; continue; }
    for (const kart of race.karts) {
      if (kart.item || kart.finished) continue;
      if (Math.hypot(kart.x - crate.x, kart.y - crate.y) < 34) {
        kart.item = rollItem(kart.place, race.karts.length);
        crate.timer = ITEM_RESPAWN;
        events.push({ type: 'pickup', kart, item: kart.item });
        break;
      }
    }
  }

  for (const pad of race.pads) {
    for (const kart of race.karts) {
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 40 && kart.spin <= 0) {
        if (kart.boost < 0.7) events.push({ type: 'pad', kart });
        kart.boost = Math.max(kart.boost, 1.0);
      }
    }
  }

  race.slicks = race.slicks.filter((slick) => {
    slick.age += dt;
    if (slick.age > 26) return false;
    for (const kart of race.karts) {
      if (kart === slick.owner && slick.age < 1.2) continue;
      if (Math.hypot(kart.x - slick.x, kart.y - slick.y) < 30) {
        hitKart(kart, events, 'slick');
        return false;
      }
    }
    return true;
  });

  race.comets = race.comets.filter((comet) => {
    comet.life -= dt;
    if (comet.life <= 0) return false;
    if (comet.target && !comet.target.finished) {
      const wanted = Math.atan2(comet.target.y - comet.y, comet.target.x - comet.x);
      let diff = (wanted - comet.angle) % (Math.PI * 2);
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      comet.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
    }
    comet.x += Math.cos(comet.angle) * 560 * dt;
    comet.y += Math.sin(comet.angle) * 560 * dt;
    race.particles.push({
      x: comet.x, y: comet.y, vx: -Math.cos(comet.angle) * 40, vy: -Math.sin(comet.angle) * 40,
      life: 0.4, maxLife: 0.4, size: 7, color: '#f5b041',
    });
    for (const kart of race.karts) {
      if (kart === comet.owner) continue;
      if (Math.hypot(kart.x - comet.x, kart.y - comet.y) < 32) {
        hitKart(kart, events, 'comet');
        return false;
      }
    }
    return true;
  });

  // Tide Magnet: while active, tow the kart along the racing line.
  for (const kart of race.karts) {
    if (kart.magnet > 0) {
      kart.magnet -= dt;
      const centre = race.track.samples[kart.sample];
      kart.x += (centre.x - kart.x) * Math.min(1, dt * 1.6);
      kart.y += (centre.y - kart.y) * Math.min(1, dt * 1.6);
      kart.angle += ((Math.atan2(centre.ty, centre.tx) - kart.angle + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 2.4);
    }
  }
}
