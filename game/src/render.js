// render.js — all Canvas 2D drawing for DRIFTLIGHT: the neon star-chart, the ship,
// the bodies, the HUD (Fuel + Data), the Survey Log panel, the scoop storm and end screens.
// Every pixel is procedural; no images are loaded anywhere.

import { MAP_W, MAP_H, RARITY, MAJOR_IDS, MAJOR_SITES, COMET_ORBIT } from './world.js';

export const W = 1280;
export const H = 800;
const PANEL_X = 872;
const TOP_H = 58;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glow(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function drawBackground(ctx, stars, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#070b26');
  g.addColorStop(0.6, '#0a1030');
  g.addColorStop(1, '#0d1238');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Parallax starfield: two slow drift layers baked into the star list by index parity.
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const drift = (t * 0.004 * s.sp * (i % 2 === 0 ? 1 : -0.6)) % 40;
    const x = ((s.x + drift) % MAP_W + MAP_W) % MAP_W;
    const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.001 * s.sp + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = i % 7 === 0 ? '#9fd8ff' : '#e8f1ff';
    ctx.beginPath();
    ctx.arc(x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Faint chart grid + nebula wash.
  ctx.strokeStyle = 'rgba(90,140,255,0.07)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= MAP_W; x += 86) {
    ctx.beginPath(); ctx.moveTo(x, TOP_H); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = TOP_H; y <= H; y += 74) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(MAP_W, y); ctx.stroke();
  }
  glow(ctx, 700, 180, 260, 'rgba(123,47,190,0.20)', 0.5);
  glow(ctx, 180, 640, 220, 'rgba(20,120,160,0.16)', 0.5);
}

// Comet Ansa's ellipse, drawn faint under everything so its path reads as a route.
export function drawCometOrbit(ctx) {
  ctx.strokeStyle = 'rgba(160,220,255,0.13)';
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 9]);
  ctx.beginPath();
  ctx.ellipse(COMET_ORBIT.cx, COMET_ORBIT.cy, COMET_ORBIT.rx, COMET_ORBIT.ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawBody(ctx, body, t, hovered, visited, scanned) {
  const { x, y, r } = body;
  const pulse = body.anomaly ? 1 + 0.12 * Math.sin(t * 0.004) : 1;
  const R = r * pulse;

  // Comet Ansa wears its tail behind its direction of travel.
  if (body.comet && body.tail) {
    const tx = -body.tail.x, ty = -body.tail.y;
    const tailLen = R * 8;
    const grad = ctx.createLinearGradient(x, y, x + tx * tailLen, y + ty * tailLen);
    grad.addColorStop(0, 'rgba(190,240,255,0.5)');
    grad.addColorStop(1, 'rgba(190,240,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x + ty * R * 0.7, y - tx * R * 0.7);
    ctx.lineTo(x + tx * tailLen, y + ty * tailLen);
    ctx.lineTo(x - ty * R * 0.7, y + tx * R * 0.7);
    ctx.closePath(); ctx.fill();
  }

  glow(ctx, x, y, R * 2.6, body.c1, body.kind === 'anomaly' || body.kind === 'gate' ? 0.55 : 0.30);

  if (body.rings) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(233,196,106,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, R * 1.9, R * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(233,196,106,0.35)';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.ellipse(0, 0, R * 1.6, R * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  const g = ctx.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.1, x, y, R);
  g.addColorStop(0, body.c1);
  g.addColorStop(1, body.c2);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();

  if (body.bands) {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x - R, y + i * R * 0.35 + Math.sin(t * 0.002 + i) * 3);
      ctx.quadraticCurveTo(x, y + i * R * 0.35 + 6, x + R, y + i * R * 0.35);
      ctx.stroke();
    }
    if (body.storm) {
      ctx.fillStyle = 'rgba(255,80,40,0.55)';
      ctx.beginPath(); ctx.ellipse(x + R * 0.3, y + R * 0.2, R * 0.45, R * 0.22, 0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  if (body.kind === 'ocean') {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = 'rgba(202,240,248,0.55)';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      for (let px = -R; px <= R; px += 4) {
        const py = y + i * R * 0.38 + Math.sin(px * 0.11 + t * 0.003 + i * 2) * 3;
        if (px === -R) ctx.moveTo(x + px, py); else ctx.lineTo(x + px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  if (body.kind === 'garden') {
    // A cracked dome over green dark: an arc, a shine, and lit garden rows.
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(64,145,108,0.5)';
    ctx.fillRect(x - R, y + R * 0.1, R * 2, R);
    ctx.strokeStyle = 'rgba(216,243,220,0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y + R * 0.15, R * 0.92, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.fillStyle = 'rgba(183,228,199,0.85)';
    for (const dx of [-0.5, -0.15, 0.2, 0.55]) {
      ctx.beginPath(); ctx.arc(x + dx * R, y + R * 0.45, 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  if (body.kind === 'glass') {
    // Black glass: a hard diagonal shine that never quite reflects anything.
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.clip();
    const sg = ctx.createLinearGradient(x - R, y - R, x + R, y + R);
    sg.addColorStop(0.32, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, 'rgba(220,230,255,0.4)');
    sg.addColorStop(0.62, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(x - R, y - R, R * 2, R * 2);
    ctx.restore();
  }
  if (body.crater) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (const [dx, dy, cr] of [[-0.3, 0.2, 0.28], [0.25, -0.25, 0.2], [0.1, 0.35, 0.16]]) {
      ctx.beginPath(); ctx.arc(x + dx * R, y + dy * R, cr * R, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (body.ice) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - R * 0.7, y - R * 0.1); ctx.lineTo(x - R * 0.1, y + R * 0.3); ctx.lineTo(x + R * 0.4, y - R * 0.35); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - R * 0.2, y - R * 0.6); ctx.lineTo(x + R * 0.3, y - R * 0.1); ctx.stroke();
  }
  if (body.wreck) {
    ctx.strokeStyle = '#dfe6ff';
    ctx.lineWidth = 2;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(0.5);
    ctx.strokeRect(-R * 0.7, -R * 0.25, R * 1.4, R * 0.5);
    ctx.beginPath(); ctx.moveTo(-R * 0.7, 0); ctx.lineTo(-R * 1.1, -R * 0.4); ctx.moveTo(-R * 0.7, 0); ctx.lineTo(-R * 1.1, R * 0.4); ctx.stroke();
    ctx.restore();
  }
  if (body.kind === 'station') {
    // Relay Echo-9: a dish, a mast, and a light that has blinked for forty years.
    ctx.strokeStyle = '#dfe6ff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - R * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(x - R * 0.35, y - R * 0.4, R * 0.55, -0.6, 1.6); ctx.stroke();
    const on = Math.sin(t * 0.004) > 0.2;
    ctx.fillStyle = on ? '#ff5a5a' : 'rgba(255,90,90,0.25)';
    ctx.beginPath(); ctx.arc(x, y - R * 1.5, 3, 0, Math.PI * 2); ctx.fill();
  }
  if (body.beacon) {
    // Ilo's cache beacon: a short mast and a patient amber blink.
    ctx.strokeStyle = 'rgba(230,220,200,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y - R * 0.5); ctx.lineTo(x, y - R * 1.35); ctx.stroke();
    const on = Math.sin(t * 0.005 + 1.3) > 0;
    ctx.fillStyle = on ? '#ffd166' : 'rgba(255,209,102,0.25)';
    ctx.beginPath(); ctx.arc(x, y - R * 1.35, 3, 0, Math.PI * 2); ctx.fill();
  }
  if (body.anomaly) {
    ctx.strokeStyle = 'rgba(255,143,209,0.9)';
    ctx.lineWidth = 2;
    const pr = R * (1.5 + 0.25 * Math.sin(t * 0.005));
    ctx.beginPath(); ctx.arc(x, y, pr, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, pr * 0.7, t * 0.002, t * 0.002 + Math.PI * 1.2); ctx.stroke();
  }

  // Name label.
  ctx.font = '600 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = hovered ? '#ffffff' : 'rgba(220,232,255,0.85)';
  ctx.fillText(body.name.toUpperCase(), x, y + R + 18);

  // Markers: visited (dot) / scanned (ring) / major site (diamond).
  if (scanned) {
    ctx.strokeStyle = '#7dffb0';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, R + 7, 0, Math.PI * 2); ctx.stroke();
  }
  if (MAJOR_IDS.includes(body.id)) {
    ctx.fillStyle = '#ffd166';
    ctx.save(); ctx.translate(x + R + 12, y - R - 6); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-4, -4, 8, 8); ctx.restore();
  }
  if (hovered) {
    ctx.strokeStyle = 'rgba(143,216,255,0.9)';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, R + 12, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

// A distress beacon: an expanding SOS ring that begs to be answered in time.
export function drawDistressMarker(ctx, x, y, t) {
  const ph = (t % 1600) / 1600;
  ctx.strokeStyle = `rgba(255,90,90,${0.85 * (1 - ph)})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, 10 + ph * 42, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ff5a5a';
  ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8f8f';
  ctx.fillText('SOS', x, y - 18);
  ctx.textAlign = 'left';
}

export function drawShip(ctx, ship, t, target) {
  // Dotted course line to the target body.
  if (target) {
    ctx.strokeStyle = 'rgba(143,216,255,0.75)';
    ctx.setLineDash([3, 7]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ship.x, ship.y); ctx.lineTo(target.x, target.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#8fd8ff';
    ctx.beginPath(); ctx.arc(target.x, target.y, 4, 0, Math.PI * 2); ctx.fill();
  }

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // Engine glow + flame.
  const flame = ship.thrust ? 10 + Math.random() * 8 : 4;
  const fg = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
  fg.addColorStop(0, 'rgba(255,200,90,0.95)');
  fg.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(-14 - flame, 0); ctx.lineTo(-12, 4); ctx.closePath(); ctx.fill();
  // Dart hull.
  ctx.fillStyle = '#eaf6ff';
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-10, -8); ctx.lineTo(-5, 0); ctx.lineTo(-10, 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#38b6ff';
  ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -4); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill();
  ctx.restore();

  glow(ctx, ship.x, ship.y, 26, 'rgba(56,182,255,0.5)', 0.6);
}

export function drawScanPulse(ctx, x, y, t, startedAt) {
  const age = (t - startedAt) / 2500;
  if (age > 1) return;
  ctx.strokeStyle = `rgba(125,255,176,${1 - age})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, 20 + age * 130, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = `rgba(125,255,176,${0.7 * (1 - age)})`;
  ctx.beginPath(); ctx.arc(x, y, 12 + age * 70, 0, Math.PI * 2); ctx.stroke();
}

// Course preview at the cursor: what this hop costs before the player commits.
// A route is a decision only when its price is visible.
export function drawHoverTip(ctx, state) {
  const body = state.hoverBody;
  if (!body || state.phase !== 'play') return;
  const cost = state.hoverCost;
  const tags = [];
  if (MAJOR_IDS.includes(body.id)) tags.push('◆ MAJOR SITE');
  if (body.find.fuel) tags.push(`ICE → +${body.find.fuel} FUEL`);
  if (body.find.scoop) tags.push('FUEL SCOOP');
  if (body.comet) tags.push('MOVING TARGET');
  if (state.harvested.has(body.id)) tags.push('✓ LOGGED');
  else if (state.scanned.has(body.id)) tags.push('SCANNED — UNLOGGED');
  else tags.push('UNSCANNED');

  const w = 224, h = tags.length > 1 ? 84 : 68;
  let x = state.mouseX + 20;
  let y = state.mouseY + 18;
  if (x + w > MAP_W - 6) x = state.mouseX - w - 14;
  if (y + h > H - 6) y = state.mouseY - h - 12;
  ctx.fillStyle = 'rgba(4,10,34,0.94)';
  roundRect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(143,216,255,0.7)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 8); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 14px Georgia, serif';
  ctx.fillText(body.name, x + 12, y + 22);
  const afford = cost !== null && cost <= state.fuel;
  ctx.fillStyle = afford ? '#8fd8ff' : '#ff8f8f';
  ctx.font = '13px "Segoe UI", sans-serif';
  let costLine = cost === null ? 'You are here.' : afford ? `Course: ${cost} fuel` : `Needs ${cost} fuel — tanks hold ${Math.floor(state.fuel)}`;
  if (cost !== null && state.storm > 0) costLine += `  ·  storm toll ~+${Math.ceil(cost * 0.6)}`;
  ctx.fillText(costLine, x + 12, y + 43);
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.fillText(tags.join('   '), x + 12, y + (tags.length > 1 ? 66 : 60));
}

export function drawHud(ctx, state) {
  // Top bar.
  ctx.fillStyle = 'rgba(4,8,28,0.85)';
  ctx.fillRect(0, 0, W, TOP_H);
  ctx.strokeStyle = 'rgba(90,140,255,0.35)';
  ctx.beginPath(); ctx.moveTo(0, TOP_H); ctx.lineTo(W, TOP_H); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 22px Georgia, serif';
  ctx.fillText('DRIFTLIGHT', 18, 36);
  ctx.fillStyle = 'rgba(220,232,255,0.75)';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('SV Pelita  ·  charting the Veil Cluster', 168, 35);

  // Fuel gauge.
  const fx = 560, fy = 18, fw = 220, fh = 20;
  ctx.fillStyle = '#0b1230';
  roundRect(ctx, fx, fy, fw, fh, 5); ctx.fill();
  const fuelFrac = Math.max(0, state.fuel / 100);
  const fuelCol = fuelFrac > 0.35 ? '#38e08a' : fuelFrac > 0.15 ? '#ffd166' : '#ff5a5a';
  ctx.fillStyle = fuelCol;
  if (fuelFrac > 0) { roundRect(ctx, fx + 2, fy + 2, (fw - 4) * fuelFrac, fh - 4, 4); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(fx, fy, fw, fh);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 14px "Segoe UI", sans-serif';
  ctx.fillText(`FUEL ${Math.round(state.fuel)}`, fx + fw + 12, fy + 15);

  // Data total.
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '700 16px "Segoe UI", sans-serif';
  ctx.fillText(`DATA  ${state.data}`, 900, 36);

  // Day + major sites (+ a storm warning that cannot be missed).
  ctx.fillStyle = 'rgba(220,232,255,0.85)';
  ctx.font = '14px "Segoe UI", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Day ${state.log.day}   ·   Sites ${state.majorFound}/${MAJOR_IDS.length}`, W - 18, 35);
  ctx.textAlign = 'left';
  if (state.storm > 0) {
    const blink = Math.sin(performance.now() * 0.012) > -0.2;
    ctx.fillStyle = blink ? '#ff5a5a' : 'rgba(255,90,90,0.35)';
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.fillText(`⚠ SOLAR STORM — BURN ×1.6 · ${Math.ceil(state.storm)}s`, 380, 52);
  }
  if (state.muted) {
    ctx.fillStyle = 'rgba(220,232,255,0.5)';
    ctx.font = '12px "Segoe UI", sans-serif';
    ctx.fillText('SOUND OFF (M)', 18, 52);
  }
}

// Low tanks change the light of the whole chart: a slow red pulse at the edges.
export function drawVignette(ctx, state, t) {
  if (state.phase !== 'play' && state.phase !== 'scoop') return;
  if (state.fuel >= 18) return;
  const depth = (18 - state.fuel) / 18;
  const a = 0.10 + depth * 0.16 * (0.6 + 0.4 * Math.sin(t * 0.006));
  const grad = ctx.createRadialGradient(MAP_W / 2, H / 2, H * 0.42, MAP_W / 2, H / 2, H * 0.78);
  grad.addColorStop(0, 'rgba(255,40,40,0)');
  grad.addColorStop(1, `rgba(255,40,40,${a})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, MAP_W, H);
}

// Button layout for the side panel: two columns, fixed rows, so drawing and
// click hit-testing always agree. main.js imports this for clicks.
export function buttonRects(state) {
  const atBody = !!state.currentBody;
  const scanned = atBody && state.scanned.has(state.currentBody.id);
  const harvested = atBody && state.harvested.has(state.currentBody.id);
  const canScoop = atBody && state.currentBody.find.scoop && scanned && !state.harvested.has(state.currentBody.id);
  return [
    { id: 'scan',    x: 890,  y: 330, w: 180, h: 46, label: 'SCAN',           hint: 'Space', enabled: atBody && !scanned && state.phase === 'play' },
    { id: 'harvest', x: 1082, y: 330, w: 180, h: 46, label: 'LOG & HARVEST',  hint: 'Enter', enabled: atBody && scanned && !harvested && state.phase === 'play' },
    { id: 'scoop',   x: 890,  y: 388, w: 180, h: 46, label: 'FUEL SCOOP',     hint: '',      enabled: canScoop && state.phase === 'play' },
    { id: 'restart', x: 1082, y: 388, w: 180, h: 46, label: 'RESTART',        hint: 'R',     enabled: state.phase === 'play' || state.phase === 'end' },
  ];
}

// The standing objective, in priority order: an expiring beacon outranks the
// guided first hop, which outranks the long survey.
function objectiveLines(state) {
  if (state.distress) {
    return {
      color: '#ff8f8f',
      lines: [`A beacon fades at ${state.distress.bodyName} — ${state.distress.daysLeft} day${state.distress.daysLeft === 1 ? '' : 's'} left.`, 'Answer it for salvage: bonus Data and fuel.'],
    };
  }
  if (!state.harvested.has('ilo')) {
    return {
      color: '#8fd8ff',
      lines: ['First hop: the beacon rock Ilo, close by port.', 'Scan it and log the survey cache to learn the ropes.'],
    };
  }
  return {
    color: '#8fd8ff',
    lines: [`Chart the six major sites ◆ — ${state.majorFound} of ${MAJOR_SITES} done.`, 'Ice refines to fuel; Orun\u2019s storm scoops it.'],
  };
}

export function drawPanel(ctx, state) {
  const x = PANEL_X;
  const buttons = buttonRects(state);
  ctx.fillStyle = 'rgba(6,10,32,0.88)';
  ctx.fillRect(x, TOP_H, W - x, H - TOP_H);
  ctx.strokeStyle = 'rgba(90,140,255,0.35)';
  ctx.beginPath(); ctx.moveTo(x, TOP_H); ctx.lineTo(x, H); ctx.stroke();

  // Objective block.
  const obj = objectiveLines(state);
  ctx.fillStyle = obj.color;
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.fillText('OBJECTIVE', x + 18, TOP_H + 26);
  ctx.fillStyle = 'rgba(232,241,255,0.92)';
  ctx.font = '13px "Segoe UI", sans-serif';
  ctx.fillText(obj.lines[0], x + 18, TOP_H + 46);
  ctx.fillText(obj.lines[1], x + 18, TOP_H + 64);
  ctx.strokeStyle = 'rgba(90,140,255,0.35)';
  ctx.beginPath(); ctx.moveTo(x + 18, TOP_H + 76); ctx.lineTo(W - 18, TOP_H + 76); ctx.stroke();

  let y = TOP_H + 102;
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '700 15px "Segoe UI", sans-serif';
  ctx.fillText('AT YOUR BERTH', x + 18, y);
  y += 26;

  const body = state.currentBody;
  if (body) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 20px Georgia, serif';
    ctx.fillText(body.name, x + 18, y);
    y += 22;
    ctx.fillStyle = 'rgba(220,232,255,0.8)';
    ctx.font = '13px "Segoe UI", sans-serif';
    ctx.fillText(kindLabel(body.kind), x + 18, y);
    y += 20;
    if (state.scanned.has(body.id)) {
      const f = body.find;
      const value = state.scanValue && state.scanValue.has(body.id) ? state.scanValue.get(body.id) : f.data;
      ctx.fillStyle = RARITY[f.rarity].color;
      ctx.font = '700 13px "Segoe UI", sans-serif';
      const fuelHint = f.fuel && !state.harvested.has(body.id) ? `  ·  +${f.fuel} FUEL` : '';
      ctx.fillText(`${RARITY[f.rarity].label}  ·  +${value} DATA${fuelHint}`, x + 18, y);
      y += 22;
      ctx.fillStyle = '#e8f1ff';
      ctx.font = 'italic 14px Georgia, serif';
      wrapText(ctx, f.text, x + 18, y, W - x - 36, 19);
      y += 46;
    } else {
      ctx.fillStyle = 'rgba(220,232,255,0.7)';
      ctx.font = 'italic 14px Georgia, serif';
      ctx.fillText('Unscanned. Something waits here.', x + 18, y);
      y += 24;
    }
  } else if (state.travelling) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 18px Georgia, serif';
    ctx.fillText('En route…', x + 18, y);
    y += 22;
    ctx.fillStyle = 'rgba(220,232,255,0.8)';
    ctx.font = '13px "Segoe UI", sans-serif';
    ctx.fillText(`Burning fuel toward ${state.targetBody.name}.`, x + 18, y);
    y += 24;
  } else {
    ctx.fillStyle = 'rgba(220,232,255,0.8)';
    ctx.font = 'italic 14px Georgia, serif';
    ctx.fillText('Deep space. Pick a body on the', x + 18, y);
    y += 20;
    ctx.fillText('chart to set course.', x + 18, y);
    y += 24;
  }

  // Action buttons (fixed two-column grid from buttonRects).
  for (const b of buttons) {
    const hover = state.hoverButton === b.id;
    ctx.fillStyle = b.enabled ? (hover ? '#1d4ed8' : '#123a8a') : '#1a2140';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8); ctx.fill();
    ctx.strokeStyle = b.enabled ? '#38b6ff' : 'rgba(120,140,200,0.4)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, b.x, b.y, b.w, b.h, 8); ctx.stroke();
    ctx.fillStyle = b.enabled ? '#ffffff' : 'rgba(200,210,235,0.5)';
    ctx.font = '700 14px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 5);
    ctx.textAlign = 'left';
    // Hints (Space / Enter / R) live in the footer line instead: drawing them under
    // the top-row buttons would collide with the second button row.
  }

  // Survey Log.
  const logY = 452;
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '700 15px "Segoe UI", sans-serif';
  ctx.fillText('SURVEY LOG', x + 18, logY);
  ctx.strokeStyle = 'rgba(90,140,255,0.35)';
  ctx.beginPath(); ctx.moveTo(x + 18, logY + 8); ctx.lineTo(W - 18, logY + 8); ctx.stroke();

  const entries = state.log.entries.slice(-4);
  let ly = logY + 34;
  if (entries.length === 0) {
    ctx.fillStyle = 'rgba(220,232,255,0.6)';
    ctx.font = 'italic 13px Georgia, serif';
    ctx.fillText('No finds yet. The cluster is waiting.', x + 18, ly);
  }
  for (const e of entries) {
    const col = e.kind === 'warning' ? '#ff8f8f' : e.kind === 'story' ? '#ff8fd1' : e.kind === 'event' ? '#ffb35c' : e.kind === 'note' ? '#8fd8ff' : '#7dffb0';
    ctx.fillStyle = col;
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.fillText(`DAY ${e.day} — ${e.title.toUpperCase()}`, x + 18, ly);
    ly += 17;
    ctx.fillStyle = 'rgba(232,241,255,0.9)';
    ctx.font = '13px Georgia, serif';
    ly += wrapText(ctx, e.text, x + 18, ly, W - x - 36, 17);
    ly += 10;
  }

  // Controls footer.
  ctx.fillStyle = 'rgba(220,232,255,0.55)';
  ctx.font = '12px "Segoe UI", sans-serif';
  ctx.fillText('Click a body to fly · Space scan · Enter log & harvest', x + 18, H - 26);
  ctx.fillText('Arrows / WASD nudge course · R restart · M sound', x + 18, H - 10);
}

export function drawBanner(ctx, banner, t) {
  if (!banner) return;
  const age = t - banner.at;
  // A pinned banner (the demo hooks hold one for screenshots) never expires.
  if (!banner.pinned && age > 3400) return;
  const alpha = banner.pinned
    ? Math.min(1, age / 300)
    : age < 300 ? age / 300 : age > 2800 ? (3400 - age) / 600 : 1;
  ctx.globalAlpha = Math.max(0, alpha);
  const w = 620, h = 64;
  const x = (MAP_W - w) / 2, y = 84; // centred over the chart, clear of the side panel
  ctx.fillStyle = 'rgba(4,10,34,0.92)';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = banner.color;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  ctx.fillStyle = banner.color;
  ctx.font = '700 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(banner.title, MAP_W / 2, y + 27);
  ctx.fillStyle = '#e8f1ff';
  ctx.font = '14px "Segoe UI", sans-serif';
  ctx.fillText(banner.sub, MAP_W / 2, y + 50);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

export function drawScoop(ctx, state, t) {
  // Storm-band mini-event overlay across the chart.
  ctx.fillStyle = 'rgba(10,6,26,0.55)';
  ctx.fillRect(0, TOP_H, MAP_W, H - TOP_H);
  const bandY = state.scoop.bandY;
  const bandH = 90;
  ctx.fillStyle = 'rgba(255,209,102,0.18)';
  ctx.fillRect(0, bandY - bandH / 2, MAP_W, bandH);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath(); ctx.moveTo(0, bandY - bandH / 2); ctx.lineTo(MAP_W, bandY - bandH / 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, bandY + bandH / 2); ctx.lineTo(MAP_W, bandY + bandH / 2); ctx.stroke();
  ctx.setLineDash([]);

  // Turbulence streaks.
  ctx.strokeStyle = 'rgba(244,162,97,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const sx = ((i * 173 + t * 0.35) % (MAP_W + 120)) - 60;
    const sy = TOP_H + ((i * 97) % (H - TOP_H - 40));
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 34, sy + 8); ctx.stroke();
  }

  // The ship inside the storm. (Status line sits below the banner, which ends at y=148.)
  const inBand = Math.abs(state.ship.y - bandY) < bandH / 2;
  ctx.fillStyle = inBand ? '#7dffb0' : '#ff5a5a';
  ctx.font = '700 18px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(inBand ? 'IN THE STREAM — SCOOPING' : 'OUT OF THE STREAM — HOLD COURSE!', MAP_W / 2, TOP_H + 118);
  ctx.textAlign = 'left';

  // Scoop progress.
  const px = 120, py = H - 70, pw = MAP_W - 240, ph = 18;
  ctx.fillStyle = '#0b1230';
  roundRect(ctx, px, py, pw, ph, 6); ctx.fill();
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, px + 2, py + 2, (pw - 4) * state.scoop.progress, ph - 4, 5); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 14px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`FUEL SCOOP  ${Math.round(state.scoop.progress * 100)}%   ·   FUEL ${Math.round(state.fuel)}`, MAP_W / 2, py - 12);
  ctx.textAlign = 'left';

  // Hull margin while out of the stream: how long before the storm wins.
  if (state.scoop.outTime > 0) {
    const left = Math.max(0, 1 - state.scoop.outTime / 3.5);
    const hx = 120, hy = H - 104, hw = MAP_W - 240, hh = 8;
    ctx.fillStyle = '#0b1230';
    roundRect(ctx, hx, hy, hw, hh, 4); ctx.fill();
    ctx.fillStyle = '#ff5a5a';
    if (left > 0) { roundRect(ctx, hx + 1, hy + 1, (hw - 2) * left, hh - 2, 3); ctx.fill(); }
    ctx.fillStyle = '#ff8f8f';
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HULL MARGIN', MAP_W / 2, hy - 6);
    ctx.textAlign = 'left';
  }
}

export function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(3,6,22,0.88)';
  ctx.fillRect(0, 0, W, H);
  const complete = state.end.kind === 'complete';
  ctx.textAlign = 'center';
  ctx.fillStyle = complete ? '#7dffb0' : '#ffd166';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText(complete ? 'SURVEY COMPLETE' : 'STRANDED IN THE VEIL', W / 2, 130);
  ctx.fillStyle = '#e8f1ff';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText(complete
    ? 'Every major site of the Veil Cluster is charted. The Pelita turns for home.'
    : 'The tanks are dry, far from any scoop. A rescue beacon is lit — the charts you made will guide them.',
    W / 2, 170);

  // Final figures.
  ctx.font = '700 26px "Segoe UI", sans-serif';
  ctx.fillStyle = '#8fd8ff';
  ctx.fillText(`DATA  ${state.data}      FUEL LEFT  ${Math.round(state.fuel)}      SITES  ${state.majorFound}/${MAJOR_IDS.length}`, W / 2, 230);
  const stats = state.end.stats;
  if (stats) {
    ctx.font = '700 17px "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(220,232,255,0.85)';
    ctx.fillText(`FINDS LOGGED  ${stats.finds}      BODIES SCANNED  ${stats.scanned} OF 20      DAYS AT SURVEY  ${stats.days}`, W / 2, 262);
  }
  if (complete) {
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 22px Georgia, serif';
    ctx.fillText(`GRADE  ${state.end.grade}`, W / 2, 300);
  }

  // The full log.
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '700 16px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THE SURVEY LOG — WHAT THE PELITA FOUND', 120, 336);
  let y = 366;
  ctx.font = '14px Georgia, serif';
  for (const e of state.log.entries) {
    if (y > 660) break;
    ctx.fillStyle = e.kind === 'warning' ? '#ff8f8f' : e.kind === 'event' ? '#ffb35c' : '#7dffb0';
    ctx.fillText(`Day ${e.day} — ${e.title}`, 120, y);
    ctx.fillStyle = 'rgba(232,241,255,0.9)';
    y += wrapText(ctx, e.text, 140, y + 20, W - 260, 19);
    y += 14;
  }
  if (state.log.entries.length === 0) {
    ctx.fillStyle = 'rgba(220,232,255,0.7)';
    ctx.fillText('Nothing logged. The cluster keeps its secrets.', 120, y);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px "Segoe UI", sans-serif';
  ctx.fillText('Press R or click RESTART to fly again', W / 2, 720);
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, t) {
  ctx.fillStyle = 'rgba(3,6,22,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 64px Georgia, serif';
  ctx.fillText('DRIFTLIGHT', W / 2, 290);
  ctx.fillStyle = '#8fd8ff';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('You are the lone survey ship SV Pelita, charting the Veil Cluster', W / 2, 335);
  ctx.fillText('before your fuel runs out.', W / 2, 368);
  ctx.fillStyle = '#e8f1ff';
  ctx.font = '16px "Segoe UI", sans-serif';
  ctx.fillText('Twenty bodies on the chart — and one comet that will not sit still.', W / 2, 424);
  ctx.fillText('Click a body to set course. Scan it. Log what you find.', W / 2, 452);
  ctx.fillText('Chart the six major sites ◆. Ice refines to fuel; gas giants let you scoop it —', W / 2, 480);
  ctx.fillText('if you can hold the storm. Answer distress beacons before they fade.', W / 2, 508);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px "Segoe UI", sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(t * 0.005);
  ctx.globalAlpha = blink;
  ctx.fillText('CLICK ANYWHERE TO BEGIN', W / 2, 566);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(220,232,255,0.6)';
  ctx.font = '13px "Segoe UI", sans-serif';
  ctx.fillText('Sound on (M to mute) · everything is clickable — the game plays mouse-only', W / 2, 600);
  ctx.textAlign = 'left';
}

function kindLabel(kind) {
  return {
    rocky: 'Rocky world', desert: 'Desert world', ice: 'Ice world', gas: 'Storm gas giant',
    moon: 'Moon', ringed: 'Ringed giant', wreck: 'Derelict wreck', anomaly: 'Anomaly',
    volcanic: 'Volcanic world', gate: 'Ancient gate', ocean: 'Ocean world',
    garden: 'Garden world', glass: 'Glass desert', station: 'Relay station', comet: 'Comet — moving',
  }[kind] || kind;
}

// Word-wrap `text` at (x, y); returns the height consumed.
function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let used = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + used);
      used += lineH;
      line = word;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, y + used);
    used += lineH;
  }
  return used;
}
