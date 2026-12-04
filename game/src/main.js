// main.js — DRIFTLIGHT game loop and state machine.
// You are SV Pelita, the lone survey ship charting the Veil Cluster before fuel runs out.
// Click a body to fly there (fuel burns by distance), Scan it, Log & Harvest its find,
// scoop fuel at the gas giant Orun, and catalogue all six major sites before you strand.

import { BODIES, MAJOR_IDS, MAJOR_SITES, START_FUEL, FUEL_PER_PX, bodyById, distance, makeStars } from './world.js';
import { createLog, logEntry, advanceDay, totalData } from './log.js';
import { createInput, wasPressed, consumeClick } from './input.js';
import {
  W, H, drawBackground, drawBody, drawShip, drawScanPulse, drawHud, drawPanel,
  drawBanner, drawScoop, drawEnd, drawTitle, buttonRects,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const input = createInput(canvas);
const stars = makeStars(220, 20261204);
const statusEl = document.getElementById('status');

const SHIP_SPEED = 280;      // px per second while travelling
const SCOOP_GAIN = 45;       // fuel a full scoop restores
const SCOOP_TIME = 14;       // seconds of in-band time to fill the scoop
const SCOOP_TOLERANCE = 3.5; // seconds out of band before a hull scare

function freshState() {
  return {
    phase: 'title', // title | play | scoop | end
    ship: { x: 430, y: 400, angle: -Math.PI / 2, thrust: false },
    fuel: START_FUEL,
    data: 0,
    majorFound: 0,
    log: createLog(),
    targetBody: null,
    currentBody: null,
    travelling: false,
    scanned: new Set(),
    harvested: new Set(),
    hoverBody: null,
    hoverButton: null,
    banner: null,
    scanPulse: null,
    scoop: null,
    end: null,
    strandedWarned: false,
  };
}

let state = freshState();

function setBanner(title, sub, color) {
  state.banner = { title, sub, color: color || '#8fd8ff', at: performance.now() };
  statusEl.textContent = `${title}. ${sub}`;
}

function recompute() {
  state.data = totalData(state.log);
  let majors = 0;
  for (const id of MAJOR_IDS) if (state.scanned.has(id)) majors++;
  state.majorFound = majors;
}

function gradeSurvey() {
  if (state.data >= 260 && state.fuel >= 25) return 'S — LEGEND OF THE VEIL';
  if (state.data >= 220) return 'A — MASTER CARTOGRAPHER';
  if (state.data >= 180) return 'B — FINE SURVEYOR';
  return 'C — SURVEY COMPLETE';
}

function endGame(kind) {
  state.phase = 'end';
  state.travelling = false;
  state.end = { kind, grade: kind === 'complete' ? gradeSurvey() : null };
  if (kind === 'complete') {
    logEntry(state.log, 'story', 'Survey complete', 'All six major sites charted. The Veil Cluster is no longer unknown.', 0);
  } else {
    logEntry(state.log, 'warning', 'Stranded', 'Fuel exhausted. The rescue beacon is lit; the charts will guide them here.', 0);
  }
  statusEl.textContent = kind === 'complete'
    ? `Survey complete. Grade ${state.end.grade}. Data ${state.data}.`
    : `Stranded in the Veil. Data ${state.data}.`;
}

function setCourse(body) {
  if (state.phase !== 'play') return;
  if (state.currentBody && state.currentBody.id === body.id) return;
  const from = { x: state.ship.x, y: state.ship.y };
  const cost = Math.ceil(distance(from, body) * FUEL_PER_PX);
  if (cost > state.fuel) {
    setBanner('NOT ENOUGH FUEL', `${body.name} needs ${cost} fuel — you have ${Math.floor(state.fuel)}. Scoop at Orun or harvest ice first.`, '#ff8f8f');
    return;
  }
  state.targetBody = body;
  state.currentBody = null;
  state.travelling = true;
  state.ship.angle = Math.atan2(body.y - state.ship.y, body.x - state.ship.x);
}

function arrive(body) {
  state.travelling = false;
  state.targetBody = null;
  state.currentBody = body;
  state.ship.thrust = false;
  advanceDay(state.log);
  if (!state.scanned.has(body.id)) {
    setBanner(`ARRIVED — ${body.name.toUpperCase()}`, 'Press Space or SCAN to see what is here.', '#8fd8ff');
  }
}

function doScan() {
  const body = state.currentBody;
  if (!body || state.phase !== 'play' || state.scanned.has(body.id)) return;
  state.scanned.add(body.id);
  state.scanPulse = { x: body.x, y: body.y, startedAt: performance.now() };
  const f = body.find;
  const entry = logEntry(state.log, 'find', f.title, f.text, 0);
  entry.bodyId = body.id;
  recompute();
  setBanner(`${f.rarity.toUpperCase()} FIND — ${f.title.toUpperCase()}`, `Worth +${f.data} Data. Log & harvest to bank it.`, '#7dffb0');
  if (MAJOR_IDS.includes(body.id)) {
    logEntry(state.log, 'story', 'Major site charted', `${body.name} is one of the six major sites. ${state.majorFound} of ${MAJOR_SITES} charted.`, 0);
  }
  if (state.majorFound >= MAJOR_SITES) endGame('complete');
}

function doHarvest() {
  const body = state.currentBody;
  if (!body || state.phase !== 'play' || !state.scanned.has(body.id) || state.harvested.has(body.id)) return;
  state.harvested.add(body.id);
  const f = body.find;
  const gained = f.data;
  const fuelGain = f.fuel || 0;
  state.fuel = Math.min(100, state.fuel + fuelGain);
  const entry = logEntry(state.log, 'note', `Logged: ${f.title}`, fuelGain > 0
    ? `Banked +${gained} Data and refined +${fuelGain} fuel from the ice.`
    : `Banked +${gained} Data. The find is in the log for good.`, gained);
  entry.bodyId = body.id;
  recompute();
  setBanner('LOGGED & HARVESTED', `+${gained} Data${fuelGain > 0 ? `, +${fuelGain} fuel` : ''}. Total Data ${state.data}.`, '#7dffb0');
}

function startScoop() {
  const body = state.currentBody;
  if (!body || !body.find.scoop || state.phase !== 'play' || !state.scanned.has(body.id)) return;
  state.phase = 'scoop';
  state.scoop = { bandY: 420, progress: 0, outTime: 0, dir: 1 };
  setBanner('FUEL SCOOP — HOLD THE STREAM', 'Steer with ↑ / ↓ or W / S. Stay inside the amber band.', '#ffd166');
}

function updateScoop(dt) {
  const s = state.scoop;
  // The storm band wanders (unless a demo holds it still for a screenshot).
  if (!s.hold) {
    s.bandY += s.dir * 46 * dt;
    if (s.bandY < 220) { s.bandY = 220; s.dir = 1; }
    if (s.bandY > 640) { s.bandY = 640; s.dir = -1; }
  }

  // Steer the ship vertically; it drifts with turbulence.
  let vy = 0;
  if (input.keys.has('arrowup') || input.keys.has('w')) vy -= 1;
  if (input.keys.has('arrowdown') || input.keys.has('s')) vy += 1;
  state.ship.y += vy * 190 * dt + Math.sin(performance.now() * 0.006) * 26 * dt;
  state.ship.y = Math.max(90, Math.min(H - 40, state.ship.y));
  state.ship.angle = vy < 0 ? -Math.PI / 2 : vy > 0 ? Math.PI / 2 : 0;

  const inBand = Math.abs(state.ship.y - s.bandY) < 45;
  if (inBand) {
    s.progress += dt / SCOOP_TIME;
    s.outTime = Math.max(0, s.outTime - dt * 2);
    state.fuel = Math.min(100, state.fuel + (SCOOP_GAIN / SCOOP_TIME) * dt);
  } else {
    s.outTime += dt;
    if (s.outTime > SCOOP_TOLERANCE) {
      state.fuel = Math.max(0, state.fuel - 8);
      logEntry(state.log, 'warning', 'Hull scare in the storm', 'The Pelita tumbled out of the stream and took a beating. Scoop aborted.', 0);
      setBanner('HULL SCARE — SCOOP ABORTED', 'Out of the stream too long. −8 fuel. Try again when ready.', '#ff8f8f');
      state.phase = 'play';
      state.scoop = null;
      return;
    }
  }
  if (s.progress >= 1) {
    state.fuel = Math.min(100, state.fuel + 10);
    logEntry(state.log, 'find', 'Full scoop at Orun', `Storm hydrogen refined: tanks topped up. Fuel now ${Math.round(state.fuel)}.`, 0);
    setBanner('SCOOP COMPLETE', `Tanks refilled — fuel ${Math.round(state.fuel)}.`, '#7dffb0');
    state.phase = 'play';
    state.scoop = null;
  }
}

function checkStranded() {
  if (state.phase !== 'play' || state.fuel > 0) return;
  const body = state.currentBody;
  const rescue = body && !state.harvested.has(body.id) && (body.find.fuel || body.find.scoop);
  if (rescue) {
    if (!state.strandedWarned) {
      state.strandedWarned = true;
      setBanner('TANKS DRY — BUT HOPE REMAINS', `${body.name} can still be harvested for fuel. Log it now.`, '#ffd166');
    }
    return;
  }
  endGame('stranded');
}

function restart() {
  state = freshState();
  state.phase = 'play';
  setBanner('A NEW SURVEY BEGINS', 'The Pelita leaves port with full tanks. Chart the Veil.', '#8fd8ff');
}

// ---- demo hook: ?demo=chart|find|scoop|end renders scripted states of the real game ----
function applyDemo(mode) {
  state.phase = 'play';
  if (mode === 'chart') {
    const tal = bodyById('tal');
    state.ship = { x: 250, y: 330, angle: Math.atan2(tal.y - 330, tal.x - 250), thrust: true };
    state.targetBody = tal;
    state.travelling = true;
    state.holdCourse = true; // demo hold: stay visibly mid-course for the screenshot
    state.fuel = 68;
    state.log.day = 3;
    const e1 = logEntry(state.log, 'find', 'Listening-post ruins', 'Day 3 — Ruins of a listening post on Vess. Someone left in a hurry; the dishes still track a dead star.', 25);
    e1.bodyId = 'vess';
    state.log.day = 4;
    const e2 = logEntry(state.log, 'find', 'Buried riverbed', 'Day 4 — A riverbed under Keth\u2019s dunes, dry for a million years. The sand remembers water.', 25);
    e2.bodyId = 'keth';
    state.scanned.add('vess');
    state.scanned.add('keth');
    state.harvested.add('vess');
    state.harvested.add('keth');
    state.log.day = 5;
  } else if (mode === 'find') {
    const d = bodyById('derelict');
    state.ship = { x: d.x + 70, y: d.y - 40, angle: Math.PI * 0.8, thrust: false };
    state.currentBody = d;
    state.fuel = 54;
    state.scanned.add('derelict');
    state.scanPulse = { x: d.x, y: d.y, startedAt: performance.now() - 200 };
    state.log.day = 3;
    const e1 = logEntry(state.log, 'find', 'Listening-post ruins', 'Day 3 — Ruins of a listening post on Vess. Someone left in a hurry.', 25);
    e1.bodyId = 'vess';
    state.log.day = 7;
    const e2 = logEntry(state.log, 'find', 'The derelict SV Lumen', 'Day 7 — The derelict SV Lumen, adrift for forty years. Her log ends mid-sentence: \u201cThe Veil is not empty.\u201d', 80);
    e2.bodyId = 'derelict';
    state.log.day = 7;
    setBanner('LEGENDARY FIND — THE DERELICT SV LUMEN', 'Worth +80 Data. Log & harvest to bank it.', '#ff8fd1');
  } else if (mode === 'scoop') {
    const o = bodyById('orun');
    state.ship = { x: 430, y: 420, angle: 0, thrust: true };
    state.currentBody = o;
    state.fuel = 41;
    state.scanned.add('orun');
    state.log.day = 5;
    const e1 = logEntry(state.log, 'find', 'The Great Storm of Orun', 'Day 5 — Orun\u2019s storm has raged for centuries. Its upper clouds are thick with harvestable hydrogen.', 45);
    e1.bodyId = 'orun';
    state.log.day = 5;
    state.phase = 'scoop';
    state.scoop = { bandY: 420, progress: 0.55, outTime: 0, dir: 1, hold: true };
    setBanner('FUEL SCOOP — HOLD THE STREAM', 'Steer with ↑ / ↓ or W / S. Stay inside the amber band.', '#ffd166');
  } else if (mode === 'end') {
    for (const id of MAJOR_IDS) state.scanned.add(id);
    for (const b of BODIES) {
      if (['vess', 'keth', 'hald', 'derelict', 'anomaly', 'veil', 'orun', 'tal', 'pyre'].includes(b.id)) {
        state.log.day = { vess: 3, keth: 4, hald: 4, orun: 5, tal: 6, derelict: 7, anomaly: 8, pyre: 9, veil: 9 }[b.id];
        const e = logEntry(state.log, 'find', b.find.title, b.find.text, b.find.data);
        e.bodyId = b.id;
      }
    }
    state.fuel = 31;
    state.log.day = 10;
    recompute();
    endGame('complete');
  }
  recompute();
}

function update(dt) {
  const now = performance.now();

  // Hover tracking (map bodies + panel buttons).
  const mx = input.mouse.x, my = input.mouse.y;
  state.hoverBody = null;
  state.hoverButton = null;
  if (mx >= 0 && mx < 860 && my > 58 && state.phase === 'play') {
    for (const b of BODIES) {
      if (Math.hypot(mx - b.x, my - b.y) < b.r + 14) { state.hoverBody = b; break; }
    }
  }
  if (mx > 872) {
    for (const btn of buttonRects(state)) {
      if (mx >= btn.x && mx <= btn.x + btn.w && my >= btn.y && my <= btn.y + btn.h) { state.hoverButton = btn.id; break; }
    }
  }

  // Clicks.
  const click = consumeClick(input);
  if (click) {
    if (state.phase === 'title') {
      state.phase = 'play';
      setBanner('A NEW SURVEY BEGINS', 'The Pelita leaves port with full tanks. Chart the Veil.', '#8fd8ff');
    } else if (state.phase === 'end') {
      restart();
    } else if (state.phase === 'play') {
      let acted = false;
      if (state.hoverButton) {
        const btn = buttonRects(state).find((b) => b.id === state.hoverButton);
        if (btn && btn.enabled) {
          acted = true;
          if (btn.id === 'scan') doScan();
          else if (btn.id === 'harvest') doHarvest();
          else if (btn.id === 'scoop') startScoop();
          else if (btn.id === 'restart') restart();
        }
      }
      if (!acted && state.hoverBody) setCourse(state.hoverBody);
    }
  }

  // Keyboard.
  if (wasPressed(input, ' ') && state.phase === 'play') doScan();
  if (wasPressed(input, 'enter') && state.phase === 'play') doHarvest();
  if (wasPressed(input, 'r')) {
    if (state.phase === 'play' || state.phase === 'end') restart();
  }

  // Nudge the ship with arrows/WASD while playing (small fuel cost, free drift).
  if (state.phase === 'play' && !state.travelling) {
    let nx = 0, ny = 0;
    if (input.keys.has('arrowleft') || input.keys.has('a')) nx -= 1;
    if (input.keys.has('arrowright') || input.keys.has('d')) nx += 1;
    if (input.keys.has('arrowup') || input.keys.has('w')) ny -= 1;
    if (input.keys.has('arrowdown') || input.keys.has('s')) ny += 1;
    if (nx || ny) {
      const len = Math.hypot(nx, ny);
      state.ship.x = Math.max(20, Math.min(840, state.ship.x + (nx / len) * 150 * dt));
      state.ship.y = Math.max(80, Math.min(780, state.ship.y + (ny / len) * 150 * dt));
      state.ship.angle = Math.atan2(ny, nx);
      state.ship.thrust = true;
      state.fuel = Math.max(0, state.fuel - 1.2 * dt);
    } else {
      state.ship.thrust = state.travelling;
    }
  }

  // Travel.
  if (state.phase === 'play' && state.travelling && state.targetBody && !state.holdCourse) {
    const t = state.targetBody;
    const dx = t.x - state.ship.x, dy = t.y - state.ship.y;
    const dist = Math.hypot(dx, dy);
    const step = SHIP_SPEED * dt;
    const burn = Math.min(dist, step) * FUEL_PER_PX;
    state.fuel = Math.max(0, state.fuel - burn);
    state.ship.angle = Math.atan2(dy, dx);
    state.ship.thrust = true;
    if (dist <= step || dist < t.r + 26) {
      state.ship.x = t.x - Math.cos(state.ship.angle) * (t.r + 34);
      state.ship.y = t.y - Math.sin(state.ship.angle) * (t.r + 34);
      arrive(t);
    } else {
      state.ship.x += (dx / dist) * step;
      state.ship.y += (dy / dist) * step;
    }
    if (state.fuel <= 0 && state.travelling) {
      // Ran dry mid-flight: drift to a stop where we are.
      state.travelling = false;
      state.targetBody = null;
      state.ship.thrust = false;
    }
  }

  if (state.phase === 'scoop') updateScoop(dt);
  checkStranded();

  // Expire the scan pulse.
  if (state.scanPulse && now - state.scanPulse.startedAt > 2600) state.scanPulse = null;
  void now;
}

function draw(t) {
  drawBackground(ctx, stars, t);
  for (const b of BODIES) {
    drawBody(ctx, b, t, state.hoverBody === b, false, state.scanned.has(b.id));
  }
  if (state.phase !== 'end') {
    drawShip(ctx, state.ship, t, state.targetBody);
  }
  if (state.scanPulse) drawScanPulse(ctx, state.scanPulse.x, state.scanPulse.y, t, state.scanPulse.startedAt);
  drawHud(ctx, state);
  if (state.phase !== 'end' && state.phase !== 'title') drawPanel(ctx, state);
  if (state.phase === 'scoop') drawScoop(ctx, state, t);
  drawBanner(ctx, state.banner, t);
  if (state.phase === 'end') drawEnd(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, t);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw(now);
  requestAnimationFrame(frame);
}

// Read-only debug handle for automated play-testing (a snapshot of public state).
window.__driftlight = {
  snapshot() {
    return {
      phase: state.phase, fuel: Math.round(state.fuel), data: state.data,
      majorFound: state.majorFound, logEntries: state.log.entries.length,
      current: state.currentBody ? state.currentBody.id : null,
      travelling: state.travelling,
      scanned: [...state.scanned], harvested: [...state.harvested],
    };
  },
};

// Boot: honour a ?demo= hook for scripted screenshot states (the game's own code renders them).
const params = new URLSearchParams(location.search);
const demo = params.get('demo');
if (demo) applyDemo(demo);
requestAnimationFrame(frame);
