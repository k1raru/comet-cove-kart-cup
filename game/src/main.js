// Comet Cove Kart Cup: race state, the game loop and screenshot scenes.
import { VIEW_W, VIEW_H, TOTAL_LAPS, RACERS, ITEMS } from './config.js';
import { buildTrack, buildScenery } from './track.js';
import { makeKart, stepKart, collideKarts, aiControls } from './karts.js';
import { buildCrates, buildPads, useItem, stepItems } from './items.js';
import { renderWorld } from './render.js';
import { drawHud, drawTitle, drawCountdown, drawResults } from './hud.js';
import { Input } from './input.js';
import { Sound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sound = new Sound();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function newRace() {
  const track = buildTrack();
  const karts = RACERS.map((def, i) => makeKart(def, i, track));
  return {
    track,
    scenery: buildScenery(track),
    karts,
    player: karts[0],
    crates: buildCrates(track),
    pads: buildPads(track),
    slicks: [],
    comets: [],
    particles: [],
    phase: 'title',           // title -> countdown -> race -> results
    countdown: 3.35,
    clock: 0,
    banner: null,
    toast: null,
    countStage: 4,
  };
}

let race = newRace();
const camera = { x: race.player.x, y: race.player.y, zoom: 0.92 };
let time = 0;

function banner(text, seconds = 2.2) {
  race.banner = { text, until: time + seconds };
}

function toast(text) {
  race.toast = { text, until: time + 2.4 };
}

function spawnParticles(x, y, color, count, speed = 130, size = 5) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.8);
    race.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.55, maxLife: 0.55, size: size * (0.6 + Math.random() * 0.8), color,
    });
  }
}

function handleEvents(events) {
  for (const e of events) {
    const isPlayer = e.kart === race.player;
    if (e.type === 'pickup' && isPlayer) {
      sound.pickup();
      toast(`${ITEMS[e.item].icon} ${ITEMS[e.item].label} — ${ITEMS[e.item].blurb}`);
      spawnParticles(e.kart.x, e.kart.y, '#aef1ff', 12);
    } else if (e.type === 'boost' || e.type === 'pad' || e.type === 'magnet') {
      if (isPlayer) sound.boost();
      spawnParticles(e.kart.x, e.kart.y, '#f39c12', 10);
    } else if (e.type === 'driftBoost') {
      if (isPlayer) { sound.driftBoost(); toast('Mini-turbo!'); }
      spawnParticles(e.kart.x, e.kart.y, '#2ecc71', 12);
    } else if (e.type === 'spin') {
      if (isPlayer) { sound.spin(); banner('SPUN OUT!', 1.2); }
      spawnParticles(e.kart.x, e.kart.y, '#ffd23f', 16, 170, 6);
    } else if (e.type === 'shieldPop') {
      if (isPlayer) { sound.pop(); toast('Bubble Guard saved you!'); }
      spawnParticles(e.kart.x, e.kart.y, '#85c1e9', 18);
    } else if (e.type === 'launch' && isPlayer) {
      sound.launch();
    } else if (e.type === 'shield' && isPlayer) {
      sound.pickup();
    }
  }
}

function updatePlaces() {
  const order = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((kart, i) => { kart.place = i + 1; });
}

function stepRace(dt) {
  const events = [];
  race.clock += dt;
  const controls = input.controls();
  if (controls.useItem) useItem(race.player, race, events);
  for (const kart of race.karts) {
    if (kart.finished) {
      // Finished karts cruise the circuit while results settle.
      stepKart(kart, aiControls(kart, race.track, kart.progress, dt), dt, race.track, events);
      continue;
    }
    const ctrl = kart === race.player
      ? controls
      : aiControls(kart, race.track, race.player.progress, dt);
    stepKart(kart, ctrl, dt, race.track, events);
    // AI uses items on a timer, sooner when it has a clear shot.
    if (kart !== race.player && kart.item) {
      kart.aiItemTimer -= dt;
      if (kart.aiItemTimer <= 0) {
        useItem(kart, race, events);
        kart.aiItemTimer = 4 + Math.random() * 7;
      }
    }
    // Drift smoke and off-road dust.
    if ((kart.drifting !== 0 || kart.offroad) && Math.abs(kart.speed) > 150 && Math.random() < 0.55) {
      race.particles.push({
        x: kart.x - Math.cos(kart.angle) * 20, y: kart.y - Math.sin(kart.angle) * 20,
        vx: -kart.vx * 0.15, vy: -kart.vy * 0.15 - 22,
        life: 0.6, maxLife: 0.6,
        size: kart.driftCharge >= 0.85 ? 8 : 5.5,
        color: kart.drifting !== 0
          ? (kart.driftCharge >= 0.85 ? '#2ecc71' : '#dfe6ec')
          : '#cbb27a',
      });
    }
    // Lap counting from unwrapped progress.
    const lapNow = Math.floor(kart.progress / race.track.length) + 1;
    if (lapNow > kart.lap && !kart.finished) {
      const lapTime = race.clock - kart.lapStart;
      if (kart.lap >= 1 && lapTime > 5) {
        kart.bestLap = kart.bestLap == null ? lapTime : Math.min(kart.bestLap, lapTime);
      }
      kart.lapStart = race.clock;
      kart.lap = lapNow;
      if (kart === race.player) {
        sound.lap();
        if (lapNow === TOTAL_LAPS) banner('FINAL LAP!', 2.4);
        else if (lapNow < TOTAL_LAPS) banner(`LAP ${lapNow}`, 1.6);
      }
    }
    if (!kart.finished && kart.progress >= TOTAL_LAPS * race.track.length) {
      kart.finished = true;
      kart.finishTime = race.clock;
      spawnParticles(kart.x, kart.y, '#ffd23f', 26, 220, 6);
      if (kart === race.player) {
        updatePlaces();
        sound.fanfare();
        race.phase = 'results';
        race.resultsAt = time;
      }
    }
  }
  collideKarts(race.karts);
  stepItems(race, dt, events);
  handleEvents(events);
  updatePlaces();
  race.particles = race.particles.filter((p) => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94; p.vy *= 0.94;
    return p.life > 0;
  });
}

function startRace() {
  const keepPhase = 'countdown';
  race = newRace();
  race.phase = keepPhase;
  camera.x = race.player.x;
  camera.y = race.player.y;
  sound.ensure();
}

// Screenshot scenes (?shot=...): deterministic, staged through real state.
function stageShot(name) {
  race = newRace();
  if (name === 'grid') {
    race.phase = 'countdown';
    race.countdown = 2.4;
  } else if (name === 'race' || name === 'items') {
    race.phase = 'race';
    race.clock = name === 'race' ? 14.382 : 41.104;
    // Mid-race pack on the harbour esses with items in hand.
    const frac = name === 'race' ? 0.30 : 0.615;
    race.karts.forEach((kart, i) => {
      const back = [0.012,0,0.004,0.02,0.028,0.036,0.044,0.052][i];
      const p = race.track.samples[Math.floor(((frac - back) % 1) * race.track.samples.length)];
      const side = [-40, 34, -12, 48, -52, 8, -28, 40][i];
      kart.x = p.x - p.ty * side;
      kart.y = p.y + p.tx * side;
      kart.angle = Math.atan2(p.ty, p.tx) + (i === 0 ? -0.18 : 0);
      kart.speed = 380 - i * 12;
      kart.sample = race.track.samples.indexOf(p);
      kart.progress = (frac - back + (name === 'items' ? 2 : 0)) * race.track.length;
      kart.lap = name === 'items' ? 3 : 1;
      kart.item = ['comet', 'chili', 'bubble', null, 'slick', null, 'magnet', null][i];
      kart.boost = i === 1 ? 1 : 0;
      kart.drifting = i === 0 ? 1 : 0;
      kart.driftCharge = i === 0 ? 0.95 : 0;
      kart.shield = i === 2 ? 5 : 0;
    });
    race.player.place = 3;
    if (name === 'items') {
      race.banner = { text: 'FINAL LAP!', until: 9999 };
      race.slicks.push({ x: race.player.x - 90, y: race.player.y + 30, owner: race.karts[4], age: 2 });
      const target = race.karts[1];
      race.comets.push({ x: target.x - 130, y: target.y - 40, angle: 0.3, target, owner: race.player, life: 5 });
    }
    updatePlaces();
    race.player.place = name === 'items' ? 2 : 3;
    camera.x = race.player.x + 60;
    camera.y = race.player.y;
    camera.zoom = 0.95;
  } else if (name === 'finish') {
    race.phase = 'results';
    race.clock = 62.42;
    const times = [61.908, 62.74, 63.31, 64.02, 65.55, 66.9, 68.24, 69.71];
    race.karts.forEach((kart, i) => {
      kart.finished = i < 6;
      kart.finishTime = i < 6 ? times[i] : null;
      kart.progress = TOTAL_LAPS * race.track.length - i * 300;
      kart.bestLap = 19.8 + i * 0.5;
    });
    race.player.finishTime = 61.908;
    race.player.bestLap = 19.714;
    updatePlaces();
    race.player.place = 1;
    race.karts.forEach((kart, i) => { kart.place = [1, 2, 3, 4, 5, 6, 7, 8][i]; });
    camera.x = race.player.x;
    camera.y = race.player.y;
  }
}

let paused = false;
let last = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;

  if (input.pressed.has('m')) sound.toggleMute();
  if (input.pressed.has('p') && race.phase === 'race') paused = !paused;

  if (race.phase === 'title') {
    if (input.clicked || input.pressed.has('enter')) startRace();
  } else if (race.phase === 'countdown') {
    race.countdown -= dt;
    const stage = Math.ceil(race.countdown - 0.35);
    if (stage !== race.countStage && stage >= 0) {
      race.countStage = stage;
      sound.ensure();
      sound.count(stage === 0);
    }
    if (race.countdown <= 0) {
      race.phase = 'race';
      race.karts.forEach((k) => { k.lapStart = 0; });
      banner('GO!', 0.9);
    }
  } else if (race.phase === 'race' && !paused) {
    stepRace(dt);
  } else if (race.phase === 'results') {
    stepRace(dt * 0.6);
    if ((input.clicked || input.pressed.has('enter')) && time - (race.resultsAt || 0) > 1) {
      startRace();
    }
  }

  // Camera: lead the player a little, zoom out with speed.
  const lookX = race.player.x + race.player.vx * 0.32;
  const lookY = race.player.y + race.player.vy * 0.32;
  camera.x += (lookX - camera.x) * Math.min(1, dt * 4.5);
  camera.y += (lookY - camera.y) * Math.min(1, dt * 4.5);
  const targetZoom = race.phase === 'title' ? 0.62 : 0.98 - Math.abs(race.player.speed) / 2600;
  camera.zoom += (targetZoom - camera.zoom) * Math.min(1, dt * 2.2);
  if (race.phase === 'title') {
    camera.x = 430 + Math.sin(time * 0.07) * 260;
    camera.y = 470 + Math.cos(time * 0.05) * 120;
  }

  sound.setEngine(Math.abs(race.player.speed) / 610, race.player.drifting !== 0);
  sound.updateMusic(dt, race.phase === 'race');

  renderWorld(ctx, race, camera, time);
  if (race.phase === 'title') drawTitle(ctx, race, time);
  else if (race.phase === 'countdown') { drawHud(ctx, race, time); drawCountdown(ctx, race); }
  else if (race.phase === 'race') drawHud(ctx, race, time);
  else if (race.phase === 'results') drawResults(ctx, race);
  if (paused && race.phase === 'race') {
    ctx.fillStyle = 'rgba(5,26,40,0.5)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.font = 'bold 54px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PAUSED — P to resume', VIEW_W / 2, VIEW_H / 2);
  }
  input.endFrame();
}

if (shot) stageShot(shot);
requestAnimationFrame(frame);

// Test hook for the smoke script (not used by the game itself).
window.__kart = {
  get race() { return race; },
  startRace,
  stepRace,
  useItem: () => useItem(race.player, race, []),
};
