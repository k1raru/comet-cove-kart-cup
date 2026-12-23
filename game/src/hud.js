// HUD, title screen, countdown, results and the minimap.
import { VIEW_W, VIEW_H, TOTAL_LAPS, ITEMS, formatTime, ordinal } from './config.js';
import { rounded, drawKart } from './render.js';

function panel(ctx, x, y, w, h, fill = 'rgba(7,30,46,0.72)') {
  ctx.fillStyle = fill;
  rounded(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  rounded(ctx, x, y, w, h, 16);
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#ffffff', align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px Trebuchet MS, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, race, time) {
  const player = race.player;
  // Place and lap, top left.
  panel(ctx, 22, 20, 252, 104);
  text(ctx, ordinal(player.place), 44, 82, 58, player.place === 1 ? '#ffd23f' : '#ffffff');
  text(ctx, `of ${race.karts.length}`, 150, 82, 24, '#bfe3f2');
  text(ctx, `LAP ${Math.min(player.lap, TOTAL_LAPS)} / ${TOTAL_LAPS}`, 44, 112, 25, '#aef1ff');
  // Race clock and best lap, top centre.
  panel(ctx, VIEW_W / 2 - 128, 20, 256, 66);
  text(ctx, formatTime(race.clock), VIEW_W / 2, 58, 34, '#ffffff', 'center');
  text(ctx, `best ${formatTime(player.bestLap)}`, VIEW_W / 2, 79, 16, '#bfe3f2', 'center', 'normal');
  // Held item, top right.
  panel(ctx, VIEW_W - 274, 20, 252, 104);
  if (player.item) {
    const item = ITEMS[player.item];
    ctx.fillStyle = item.color;
    ctx.beginPath(); ctx.arc(VIEW_W - 226, 66, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(item.icon, VIEW_W - 226, 68);
    text(ctx, item.label, VIEW_W - 186, 62, 23);
    text(ctx, 'SPACE / click', VIEW_W - 186, 90, 16, '#bfe3f2', 'left', 'normal');
  } else {
    text(ctx, 'ITEM', VIEW_W - 148, 60, 22, '#7fb3c8', 'center');
    text(ctx, 'hit a ? crate', VIEW_W - 148, 92, 17, '#bfe3f2', 'center', 'normal');
  }
  // Speedometer, bottom right.
  const kmh = Math.round(Math.abs(player.speed) * 0.42);
  panel(ctx, VIEW_W - 224, VIEW_H - 112, 202, 88);
  text(ctx, `${kmh}`, VIEW_W - 66, VIEW_H - 52, 52, player.boost > 0 ? '#ffd23f' : '#ffffff', 'right');
  text(ctx, 'km/h', VIEW_W - 52, VIEW_H - 52, 19, '#bfe3f2');
  if (player.drifting !== 0) {
    const charged = Math.min(1, player.driftCharge / 0.85);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rounded(ctx, VIEW_W - 204, VIEW_H - 42, 162, 12, 6); ctx.fill();
    ctx.fillStyle = charged >= 1 ? '#2ecc71' : '#5dade2';
    rounded(ctx, VIEW_W - 204, VIEW_H - 42, 162 * charged, 12, 6); ctx.fill();
    text(ctx, charged >= 1 ? 'RELEASE FOR TURBO!' : 'DRIFTING…', VIEW_W - 123, VIEW_H - 48, 14, '#ffffff', 'center');
  } else if (player.boost > 0) {
    text(ctx, 'BOOST!', VIEW_W - 123, VIEW_H - 40, 19, '#ffd23f', 'center');
  }
  drawMinimap(ctx, race);
  drawStandings(ctx, race);
  // Centre announcements: final lap, wrong way, item pickup toast.
  if (race.banner && race.banner.until > time) {
    const a = Math.min(1, (race.banner.until - time) / 0.4);
    ctx.globalAlpha = a;
    text(ctx, race.banner.text, VIEW_W / 2, 196, 52, '#ffd23f', 'center');
    ctx.globalAlpha = 1;
  }
  if (race.toast && race.toast.until > time) {
    panel(ctx, VIEW_W / 2 - 190, VIEW_H - 92, 380, 52);
    text(ctx, race.toast.text, VIEW_W / 2, VIEW_H - 58, 22, '#ffffff', 'center');
  }
}

function drawMinimap(ctx, race) {
  const x = 22, y = VIEW_H - 196, w = 252, h = 172;
  panel(ctx, x, y, w, h, 'rgba(7,30,46,0.6)');
  const samples = race.track.samples;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  const scale = Math.min((w - 28) / (maxX - minX), (h - 28) / (maxY - minY));
  const px = (wx) => x + w / 2 + (wx - (minX + maxX) / 2) * scale;
  const py = (wy) => y + h / 2 + (wy - (minY + maxY) / 2) * scale;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  samples.forEach((s, i) => (i === 0 ? ctx.moveTo(px(s.x), py(s.y)) : ctx.lineTo(px(s.x), py(s.y))));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#4a4f57';
  ctx.lineWidth = 4;
  ctx.stroke();
  // Start line tick.
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(px(samples[0].x) - 3, py(samples[0].y) - 3, 6, 6);
  for (const kart of race.karts) {
    ctx.fillStyle = kart.def.paint;
    ctx.strokeStyle = kart === race.player ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = kart === race.player ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(px(kart.x), py(kart.y), kart === race.player ? 7 : 5.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
}

function drawStandings(ctx, race) {
  const order = [...race.karts].sort((a, b) => a.place - b.place);
  const x = VIEW_W - 196, y = 140;
  panel(ctx, x, y, 174, 30 + order.length * 25, 'rgba(7,30,46,0.55)');
  order.forEach((kart, i) => {
    const yy = y + 34 + i * 25;
    ctx.fillStyle = kart.def.paint;
    ctx.beginPath(); ctx.arc(x + 24, yy - 6, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}`, x + 44, yy, 17, '#bfe3f2');
    text(ctx, kart.def.name, x + 66, yy, 17, kart === race.player ? '#ffd23f' : '#ffffff');
  });
}

export function drawTitle(ctx, race, time) {
  ctx.fillStyle = 'rgba(5,26,40,0.42)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 430, 66, 860, 300, 'rgba(7,30,46,0.78)');
  text(ctx, 'COMET COVE', VIEW_W / 2, 152, 76, '#ffd23f', 'center');
  text(ctx, 'KART CUP', VIEW_W / 2, 224, 76, '#ffffff', 'center');
  text(ctx, 'Three laps around the cove. Drift the hairpins, raid the ? crates,', VIEW_W / 2, 272, 22, '#d6f0fa', 'center', 'normal');
  text(ctx, 'and find the orchard shortcut before Mira does.', VIEW_W / 2, 302, 22, '#d6f0fa', 'center', 'normal');
  // The whole grid parades under the title.
  race.karts.forEach((kart, i) => {
    const x = 190 + i * 128;
    const y = 452 + Math.sin(time * 3 + i * 1.4) * 5;
    drawKart(ctx, { ...kart, x, y, angle: 0, speed: 0, boost: 0, item: null, shield: 0, spin: 0, squash: 0 }, time, i === 0);
    text(ctx, kart.def.name, x, 512, 18, i === 0 ? '#ffd23f' : '#ffffff', 'center');
  });
  const pulse = 0.75 + Math.sin(time * 4.5) * 0.25;
  ctx.globalAlpha = pulse;
  panel(ctx, VIEW_W / 2 - 250, 548, 500, 66, 'rgba(230,59,46,0.92)');
  text(ctx, 'CLICK OR PRESS ENTER TO RACE', VIEW_W / 2, 591, 27, '#ffffff', 'center');
  ctx.globalAlpha = 1;
  text(ctx, 'WASD / arrows drive · SHIFT drift · SPACE item · mouse works too', VIEW_W / 2, 656, 19, '#d6f0fa', 'center', 'normal');
}

export function drawCountdown(ctx, race) {
  const t = race.countdown;
  const label = t > 0.35 ? String(Math.ceil(t - 0.35)) : 'GO!';
  ctx.fillStyle = 'rgba(5,26,40,0.25)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const frac = t > 0.35 ? 1 - ((t - 0.35) % 1) : 1;
  const size = 120 + frac * 70;
  text(ctx, label, VIEW_W / 2, VIEW_H / 2 + 60, size, label === 'GO!' ? '#2ecc71' : '#ffd23f', 'center');
  text(ctx, 'On the grid at Comet Cove — 3 laps, 8 racers', VIEW_W / 2, 120, 26, '#ffffff', 'center');
}

export function drawResults(ctx, race) {
  ctx.fillStyle = 'rgba(5,26,40,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 340, 60, 680, 560, 'rgba(7,30,46,0.88)');
  const place = race.player.place;
  text(ctx, place === 1 ? '🏆 YOU WIN THE CUP!' : `FINISHED ${ordinal(place)}`, VIEW_W / 2, 140, 48, place === 1 ? '#ffd23f' : '#ffffff', 'center');
  text(ctx, `Your time ${formatTime(race.player.finishTime)} · best lap ${formatTime(race.player.bestLap)}`, VIEW_W / 2, 182, 21, '#bfe3f2', 'center', 'normal');
  const order = [...race.karts].sort((a, b) => a.place - b.place);
  order.forEach((kart, i) => {
    const y = 238 + i * 42;
    if (kart === race.player) {
      ctx.fillStyle = 'rgba(255,210,63,0.18)';
      rounded(ctx, VIEW_W / 2 - 300, y - 30, 600, 40, 10); ctx.fill();
    }
    ctx.fillStyle = kart.def.paint;
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 262, y - 9, 13, 0, Math.PI * 2); ctx.fill();
    text(ctx, ordinal(i + 1), VIEW_W / 2 - 228, y, 25, i === 0 ? '#ffd23f' : '#bfe3f2');
    text(ctx, kart.def.name, VIEW_W / 2 - 150, y, 25, kart === race.player ? '#ffd23f' : '#ffffff');
    text(ctx, kart.finishTime != null ? formatTime(kart.finishTime) : 'still racing…', VIEW_W / 2 + 286, y, 22, '#d6f0fa', 'right', 'normal');
  });
  panel(ctx, VIEW_W / 2 - 260, 584, 520, 56, 'rgba(230,59,46,0.92)');
  text(ctx, 'CLICK OR PRESS ENTER — RACE AGAIN', VIEW_W / 2, 620, 23, '#ffffff', 'center');
}
