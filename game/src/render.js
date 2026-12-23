// Canvas rendering: the cove, the circuit, karts, items and effects.
// The camera follows the player; everything is drawn in world units.
import { VIEW_W, VIEW_H, ITEMS } from './config.js';
import { WORLD } from './track.js';

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawGround(ctx, time) {
  // Sea around the island, sand rim, then grass.
  const sea = ctx.createLinearGradient(WORLD.minX, WORLD.minY, WORLD.minX, WORLD.maxY);
  sea.addColorStop(0, '#1b7fa8');
  sea.addColorStop(1, '#0f5d84');
  ctx.fillStyle = sea;
  ctx.fillRect(WORLD.minX - 900, WORLD.minY - 900, WORLD.maxX - WORLD.minX + 1800, WORLD.maxY - WORLD.minY + 1800);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const y = WORLD.minY - 500 + i * 95 + Math.sin(time * 0.7 + i) * 6;
    ctx.beginPath();
    for (let x = WORLD.minX - 800; x < WORLD.maxX + 800; x += 90) {
      ctx.lineTo(x, y + Math.sin(x / 140 + time + i * 2) * 7);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#eed9a4';
  rounded(ctx, WORLD.minX, WORLD.minY, WORLD.maxX - WORLD.minX, WORLD.maxY - WORLD.minY, 260);
  ctx.fill();
  const grass = ctx.createLinearGradient(0, WORLD.minY, 0, WORLD.maxY);
  grass.addColorStop(0, '#7cc45e');
  grass.addColorStop(1, '#5da84a');
  ctx.fillStyle = grass;
  rounded(ctx, WORLD.minX + 55, WORLD.minY + 55, WORLD.maxX - WORLD.minX - 110, WORLD.maxY - WORLD.minY - 110, 220);
  ctx.fill();
  // Mowing stripes.
  ctx.save();
  rounded(ctx, WORLD.minX + 55, WORLD.minY + 55, WORLD.maxX - WORLD.minX - 110, WORLD.maxY - WORLD.minY - 110, 220);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = WORLD.minX; x < WORLD.maxX; x += 220) ctx.fillRect(x, WORLD.minY, 110, WORLD.maxY - WORLD.minY);
  ctx.restore();
}

function strokeLoop(ctx, samples, width, style, dash = null, offset = 0) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash(dash || []);
  ctx.lineDashOffset = offset;
  ctx.beginPath();
  samples.forEach((s, i) => (i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y)));
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawRoad(ctx, track, time) {
  const { samples, width } = track;
  strokeLoop(ctx, samples, width + 26, '#d8c690');            // sandy shoulder
  strokeLoop(ctx, samples, width + 14, '#c0392b');            // kerb base
  strokeLoop(ctx, samples, width + 14, '#f7f7f7', [46, 46]);  // kerb stripes
  strokeLoop(ctx, samples, width, '#4a4f57');                 // tarmac
  strokeLoop(ctx, samples, width - 10, '#565c66');
  strokeLoop(ctx, samples, 5, 'rgba(255,255,255,0.75)', [34, 40]); // centre dashes
  // Start/finish chequers across the road at sample 0.
  const s = samples[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  const cell = width / 8;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#1c1c1c' : '#ffffff';
      ctx.fillRect(-cell / 2 + r * cell, -width / 2 + c * cell, cell, cell);
    }
  }
  ctx.restore();
  // Animated chevrons on the hairpin to read the corner early.
  ctx.fillStyle = `rgba(255,210,63,${0.65 + Math.sin(time * 5) * 0.3})`;
  for (const frac of [0.335, 0.355]) {
    const p = samples[Math.floor(frac * samples.length)];
    ctx.save();
    ctx.translate(p.x - p.ty * (width / 2 + 34), p.y + p.tx * (width / 2 + 34));
    ctx.rotate(Math.atan2(p.ty, p.tx));
    ctx.beginPath();
    ctx.moveTo(16, 0); ctx.lineTo(-10, -16); ctx.lineTo(-4, 0); ctx.lineTo(-10, 16);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawScenery(ctx, scenery, time) {
  for (const item of scenery) {
    const { x, y, s } = item;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    if (item.kind === 'pine') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(6, 10, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7a4a21'; ctx.fillRect(-4, 0, 8, 16);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = ['#1e7a46', '#249653', '#2eb864'][i];
        ctx.beginPath();
        ctx.moveTo(0, -52 + i * 18);
        ctx.lineTo(26 - i * 5, -8 + i * 14);
        ctx.lineTo(-26 + i * 5, -8 + i * 14);
        ctx.closePath(); ctx.fill();
      }
    } else if (item.kind === 'palm') {
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.quadraticCurveTo(8, -14, 16, -34); ctx.stroke();
      ctx.strokeStyle = '#27ae60'; ctx.lineWidth = 6;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + item.hue;
        ctx.beginPath();
        ctx.moveTo(16, -34);
        ctx.quadraticCurveTo(16 + Math.cos(a) * 24, -34 + Math.sin(a) * 14 - 8, 16 + Math.cos(a) * 40, -34 + Math.sin(a) * 22 + 8);
        ctx.stroke();
      }
    } else if (item.kind === 'house') {
      const walls = ['#fdebd0', '#f9e2ae', '#d6eaf8', '#fadbd8'][Math.floor(item.hue * 4) % 4];
      ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(-30, 16, 68, 12);
      ctx.fillStyle = walls; ctx.fillRect(-32, -18, 64, 40);
      ctx.fillStyle = ['#c0392b', '#2874a6', '#b9770e'][Math.floor(item.hue * 3) % 3];
      ctx.beginPath(); ctx.moveTo(-40, -18); ctx.lineTo(0, -48); ctx.lineTo(40, -18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5d4037'; ctx.fillRect(-8, 0, 16, 22);
      ctx.fillStyle = '#aed6f1'; ctx.fillRect(-26, -8, 13, 13); ctx.fillRect(14, -8, 13, 13);
    } else if (item.kind === 'rock') {
      ctx.fillStyle = '#95a5a6';
      ctx.beginPath();
      ctx.moveTo(-24, 12); ctx.lineTo(-12, -16); ctx.lineTo(10, -22); ctx.lineTo(26, 4); ctx.lineTo(18, 14);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#bdc3c7';
      ctx.beginPath(); ctx.moveTo(-12, -16); ctx.lineTo(10, -22); ctx.lineTo(14, -2); ctx.lineTo(-4, 2); ctx.closePath(); ctx.fill();
    } else if (item.kind === 'flowers') {
      const cols = ['#ff6b9d', '#ffd23f', '#ffffff', '#c39bd3'];
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = cols[(i + Math.floor(item.hue * 4)) % 4];
        ctx.beginPath();
        ctx.arc(Math.sin(i * 2.4 + item.hue * 9) * 22, Math.cos(i * 1.7) * 14, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (item.kind === 'lamp') {
      ctx.strokeStyle = '#2c3e50'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(0, -30); ctx.stroke();
      ctx.fillStyle = '#f9e79f';
      ctx.beginPath(); ctx.arc(0, -36, 8, 0, Math.PI * 2); ctx.fill();
    } else if (item.kind === 'lighthouse') {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath(); ctx.ellipse(14, 66, 52, 16, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#e63b2e' : '#ffffff';
        const wTop = 26 - i * 2.4, wBot = 30 - i * 2.4;
        ctx.beginPath();
        ctx.moveTo(-wBot, 64 - i * 30); ctx.lineTo(wBot, 64 - i * 30);
        ctx.lineTo(wTop, 34 - i * 30); ctx.lineTo(-wTop, 34 - i * 30);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#2c3e50'; ctx.fillRect(-18, -102, 36, 18);
      ctx.fillStyle = '#f9e79f'; ctx.fillRect(-12, -98, 24, 11);
      const beam = ctx.createLinearGradient(0, -92, -330, -60 + Math.sin(time * 0.8) * 40);
      beam.addColorStop(0, 'rgba(249,231,159,0.5)');
      beam.addColorStop(1, 'rgba(249,231,159,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, -92); ctx.lineTo(-330, -110 + Math.sin(time * 0.8) * 40); ctx.lineTo(-330, -30 + Math.sin(time * 0.8) * 40);
      ctx.closePath(); ctx.fill();
    } else if (item.kind === 'grandstand') {
      ctx.fillStyle = '#7f8c8d'; ctx.fillRect(-190, -10, 380, 66);
      for (let r = 0; r < 3; r++) {
        for (let i = 0; i < 34; i++) {
          ctx.fillStyle = ['#e63b2e', '#2e9be6', '#ffd23f', '#ff6b9d', '#ffffff'][(i * 7 + r * 3) % 5];
          const bounce = Math.sin(time * 6 + i * 1.3 + r) * 2.4;
          ctx.beginPath(); ctx.arc(-176 + i * 10.6, 6 + r * 17 + bounce, 4.6, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.fillStyle = '#2874a6'; ctx.fillRect(-200, -34, 400, 16);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('COMET COVE KART CUP', 0, -21);
    } else if (item.kind === 'arch') {
      // Start gantry across the road, drawn in road space by main via flag.
      ctx.fillStyle = '#2c3e50';
      ctx.fillRect(-14, -118, 16, 236);
      ctx.fillRect(-14, 102, 16, 16);
      ctx.save();
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(-118, -16, 236, 34);
      ctx.fillStyle = '#7d3c0a';
      ctx.font = 'bold 21px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('START', 0, 8);
      ctx.restore();
    }
    ctx.restore();
  }
}

function drawCratesAndPads(ctx, race, time) {
  for (const pad of race.pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    const glow = 0.55 + Math.sin(time * 7) * 0.3;
    ctx.fillStyle = `rgba(46,204,113,${glow})`;
    rounded(ctx, -34, -30, 68, 60, 10); ctx.fill();
    ctx.fillStyle = '#145a32';
    for (const off of [-16, 6]) {
      ctx.beginPath();
      ctx.moveTo(off + 16, 0); ctx.lineTo(off - 6, -20); ctx.lineTo(off - 6, 20);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  for (const crate of race.crates) {
    if (crate.timer > 0) continue;
    const bob = Math.sin(time * 3.4 + crate.spin) * 4;
    ctx.save();
    ctx.translate(crate.x, crate.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 20 - bob, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.sin(crate.spin) * 0.16);
    const grad = ctx.createLinearGradient(-20, -20, 20, 20);
    grad.addColorStop(0, '#aef1ff');
    grad.addColorStop(0.5, '#5dade2');
    grad.addColorStop(1, '#2e86c1');
    ctx.fillStyle = grad;
    rounded(ctx, -20, -20, 40, 40, 9); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    rounded(ctx, -20, -20, 40, 40, 9); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 27px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
  for (const slick of race.slicks) {
    ctx.save();
    ctx.translate(slick.x, slick.y);
    ctx.fillStyle = 'rgba(20,24,32,0.88)';
    ctx.beginPath(); ctx.ellipse(0, 0, 27, 19, slick.age, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(120,160,220,0.5)';
    ctx.beginPath(); ctx.ellipse(-7, -5, 11, 6, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const comet of race.comets) {
    ctx.save();
    ctx.translate(comet.x, comet.y);
    ctx.rotate(comet.angle);
    ctx.fillStyle = '#f5b041';
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fdebd0';
    ctx.beginPath(); ctx.arc(4, -3, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(245,176,65,0.55)';
    ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(-42, 0); ctx.lineTo(-10, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

export function drawKart(ctx, kart, time, isPlayer) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Name plate for rivals, marker arrow for the player.
  if (isPlayer) {
    const bob = Math.sin(time * 5) * 3;
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = '#7d3c0a'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -46 + bob); ctx.lineTo(-11, -62 + bob); ctx.lineTo(11, -62 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.font = 'bold 13px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    const w = ctx.measureText(kart.def.name).width + 12;
    rounded(ctx, -w / 2, -52, w, 18, 9); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(kart.def.name, 0, -39);
  }
  ctx.rotate(kart.angle);
  const squash = 1 - kart.squash * 0.12;
  ctx.scale(1 / squash, squash);
  // Shadow and boost flame.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(3, 7, 27, 17, 0, 0, Math.PI * 2); ctx.fill();
  if (kart.boost > 0) {
    const flicker = 26 + Math.sin(time * 46 + kart.index * 3) * 9;
    const flame = ctx.createLinearGradient(-24, 0, -24 - flicker - 22, 0);
    flame.addColorStop(0, '#fff3b0');
    flame.addColorStop(0.45, '#f39c12');
    flame.addColorStop(1, 'rgba(231,76,60,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-23, -9); ctx.lineTo(-24 - flicker - 22, 0); ctx.lineTo(-23, 9);
    ctx.closePath(); ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = '#1c1c1c';
  for (const [wx, wy] of [[15, -17], [15, 17], [-16, -18], [-16, 18]]) {
    rounded(ctx, wx - 8, wy - 6, 16, 12, 5); ctx.fill();
    ctx.fillStyle = '#d5d8dc';
    ctx.beginPath(); ctx.arc(wx, wy, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1c1c';
  }
  // Body: nose, cockpit, rear wing, racing stripe.
  ctx.fillStyle = kart.def.paint;
  rounded(ctx, -24, -16, 50, 32, 13); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(24, -11); ctx.lineTo(38, 0); ctx.lineTo(24, 11); ctx.closePath(); ctx.fill();
  ctx.fillStyle = kart.def.trim;
  ctx.fillRect(-22, -4, 52, 8);
  ctx.fillStyle = kart.def.paint;
  rounded(ctx, -30, -20, 10, 40, 4); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  rounded(ctx, -13, -11, 24, 22, 9); ctx.fill();
  // Driver: suit, helmet with visor stripe.
  ctx.fillStyle = kart.def.trim;
  ctx.beginPath(); ctx.arc(-2, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.def.helmet;
  ctx.beginPath(); ctx.arc(1, 0, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.def.paint;
  ctx.fillRect(-8, -3, 18, 6);
  ctx.fillStyle = 'rgba(20,30,45,0.9)';
  rounded(ctx, 5, -6, 6, 12, 3); ctx.fill();
  // Held item badge on the rear wing.
  if (kart.item) {
    ctx.fillStyle = ITEMS[kart.item].color;
    ctx.beginPath(); ctx.arc(-26, 0, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ITEMS[kart.item].icon, -26, 1);
  }
  ctx.restore();
  // Bubble shield and spin stars sit above the kart, unrotated.
  if (kart.shield > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.fillStyle = 'rgba(133,193,233,0.28)';
    ctx.strokeStyle = 'rgba(214,234,248,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 36 + Math.sin(time * 6) * 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(-13, -16, 9, 5, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (kart.spin > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y - 30);
    ctx.fillStyle = '#ffd23f';
    ctx.font = '17px sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = time * 9 + (i * Math.PI * 2) / 3;
      ctx.fillText('★', Math.cos(a) * 20, Math.sin(a) * 7);
    }
    ctx.restore();
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Full world render with a smoothed follow camera and speed zoom-out.
export function renderWorld(ctx, race, camera, time) {
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  drawGround(ctx, time);
  drawRoad(ctx, race.track, time);
  drawScenery(ctx, race.scenery.filter((s) => s.kind !== 'arch'), time);
  drawCratesAndPads(ctx, race, time);
  drawParticles(ctx, race.particles);
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, time, kart === race.player);
  // The start gantry stands over the grid.
  const arch = race.scenery.find((s) => s.kind === 'arch');
  if (arch) drawScenery(ctx, [arch], time);
  ctx.restore();
  // Vignette.
  const v = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.55, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(4,24,38,0.34)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export { rounded };
