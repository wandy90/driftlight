// main.js — DRIFTLIGHT game loop and state machine.
// You are SV Pelita, the lone survey ship charting the Veil Cluster before fuel runs out.
// Click a body to fly there (fuel burns by distance), Scan it, Log & Harvest its find,
// scoop fuel at the gas giant Orun, answer distress beacons before they fade, ride out
// solar storms, and catalogue all six major sites before you strand.

import { BODIES, MAJOR_IDS, MAJOR_SITES, START_FUEL, FUEL_PER_PX, bodyById, distance, makeStars, cometPos } from './world.js';
import { createLog, logEntry, advanceDay, totalData, findCount } from './log.js';
import { createInput, wasPressed, consumeClick } from './input.js';
import {
  DISTRESS_DATA, DISTRESS_FUEL, DISTRESS_DAYS, STORM_SECONDS, STORM_BURN, STORM_CHANCE,
  makeRng, pickDistressTarget, distressTitle, distressText, STORM_TITLE, stormText,
} from './events.js';
import { sfx, unlockAudio, toggleMuted } from './audio.js';
import { createParticles, spawnBurst, spawnTrail, spawnSpray, updateParticles, drawParticles } from './particles.js';
import {
  W, H, drawBackground, drawCometOrbit, drawBody, drawShip, drawScanPulse, drawHud, drawPanel,
  drawBanner, drawScoop, drawEnd, drawTitle, drawDistressMarker, drawHoverTip, drawVignette, buttonRects,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const input = createInput(canvas);
const stars = makeStars(220, 20261204);
const statusEl = document.getElementById('status');
const comet = bodyById('comet');

const SHIP_SPEED = 280;      // px per second while travelling
const SCOOP_GAIN = 48;       // fuel a full scoop restores
const SCOOP_TIME = 11;       // seconds of in-band time to fill the scoop
const SCOOP_TOLERANCE = 3.5; // seconds out of band before a hull scare

let runCounter = 0;

function freshState() {
  runCounter += 1;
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
    scanValue: new Map(),  // body id -> Data its scan is worth (base + synergy + beacon salvage)
    scanFuel: new Map(),   // body id -> extra fuel its harvest grants (beacon salvage)
    hoverBody: null,
    hoverButton: null,
    hoverCost: null,
    mouseX: -1,
    mouseY: -1,
    banner: null,
    scanPulse: null,
    scoop: null,
    end: null,
    strandedWarned: false,
    fx: createParticles(),
    shake: 0,
    timeSec: 0,
    storm: 0,              // seconds of solar storm remaining
    distress: null,        // { bodyId, bodyName, expiresDay, daysLeft }
    distressCount: 0,
    rng: makeRng(987654321 + runCounter * 7919),
    muted: false,
    berth: null,           // offset from a moving berth (the comet) to the ship
    scoopTick: 0,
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
  if (state.data >= 430 && state.fuel >= 20) return 'S — LEGEND OF THE VEIL';
  if (state.data >= 360) return 'A — MASTER CARTOGRAPHER';
  if (state.data >= 290) return 'B — FINE SURVEYOR';
  return 'C — SURVEY COMPLETE';
}

function endGame(kind) {
  state.phase = 'end';
  state.travelling = false;
  state.end = {
    kind,
    grade: kind === 'complete' ? gradeSurvey() : null,
    stats: { finds: findCount(state.log), scanned: state.scanned.size, days: state.log.day },
  };
  if (kind === 'complete') {
    logEntry(state.log, 'story', 'Survey complete', 'All six major sites charted. The Veil Cluster is no longer unknown.', 0);
  } else {
    logEntry(state.log, 'warning', 'Stranded', 'Fuel exhausted. The rescue beacon is lit; the charts will guide them here.', 0);
  }
  sfx.end(kind === 'complete');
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
    sfx.warning();
    return;
  }
  state.targetBody = body;
  state.currentBody = null;
  state.berth = null;
  state.travelling = true;
  state.ship.angle = Math.atan2(body.y - state.ship.y, body.x - state.ship.x);
  sfx.setCourse();
}

// ---- the Veil pushes back: beacons and storms, rolled on each arrival ----

function expireDistress() {
  const d = state.distress;
  logEntry(state.log, 'warning', 'Beacon faded', `The distress call from ${d.bodyName} went quiet. Whatever waited there waits no longer.`, 0);
  setBanner('THE BEACON FADED', `${d.bodyName}'s call went unanswered. The salvage is lost.`, '#ff8f8f');
  state.distress = null;
}

// Rolls the arrival surprises. Returns true when it set a banner, so arrive()
// does not pave over the more important news with its own "ARRIVED" line.
function rollEvents() {
  // An old beacon dies on arrival if its days ran out.
  if (state.distress && state.log.day > state.distress.expiresDay) {
    expireDistress();
    return true;
  }

  // A new beacon lights up — never two at once, at most two a run.
  if (!state.distress && state.distressCount < 2 && state.log.day >= 4 && state.rng() < 0.55) {
    const target = pickDistressTarget(BODIES, state.scanned, state.currentBody ? state.currentBody.id : null, state.rng);
    if (target) {
      state.distress = {
        bodyId: target.id, bodyName: target.name,
        // Answerable on DISTRESS_DAYS arrival-days including this one.
        expiresDay: state.log.day + DISTRESS_DAYS - 1, daysLeft: DISTRESS_DAYS,
      };
      state.distressCount += 1;
      logEntry(state.log, 'event', distressTitle(target), distressText(target), 0);
      setBanner('DISTRESS BEACON', `${target.name} is calling. Answer within ${DISTRESS_DAYS} days for salvage.`, '#ffb35c');
      sfx.event();
      return true; // one surprise per arrival is enough
    }
  }

  // A solar storm breaks over the cluster.
  if (state.storm <= 0 && state.log.day >= 3 && state.rng() < STORM_CHANCE) {
    state.storm = STORM_SECONDS;
    state.shake = Math.max(state.shake, 5);
    logEntry(state.log, 'event', STORM_TITLE, stormText(), 0);
    setBanner('SOLAR STORM', `Every burn costs ${Math.round((STORM_BURN - 1) * 100)}% more for ${STORM_SECONDS} seconds. Wait it out, or pay.`, '#ff8f8f');
    sfx.event();
    return true;
  }
  return false;
}

function arrive(body) {
  state.travelling = false;
  state.targetBody = null;
  state.currentBody = body;
  state.ship.thrust = false;
  state.berth = body.comet ? { dx: state.ship.x - body.x, dy: state.ship.y - body.y } : null;
  advanceDay(state.log);
  sfx.arrive();
  spawnBurst(state.fx, state.ship.x, state.ship.y, { count: 10, color: '#8fd8ff', speed: 70, life: 0.5, size: 1.8 });
  const eventSpoke = rollEvents();
  if (!eventSpoke && !state.scanned.has(body.id) && state.phase === 'play') {
    setBanner(`ARRIVED — ${body.name.toUpperCase()}`, 'Press Space or SCAN to see what is here.', '#8fd8ff');
  }
}

function doScan() {
  const body = state.currentBody;
  if (!body || state.phase !== 'play' || state.scanned.has(body.id)) return;
  state.scanned.add(body.id);
  state.scanPulse = { x: body.x, y: body.y, startedAt: performance.now() };
  const f = body.find;
  let value = f.data;

  // Synergy: some finds are worth more when another was charted first.
  if (f.bonusIf && state.scanned.has(f.bonusIf.body)) {
    value += f.bonusIf.data;
    logEntry(state.log, 'story', 'It connects', f.bonusIf.note, 0);
  }

  // Beacon salvage: answering a distress call pays on top of the find itself.
  let beacon = false;
  if (state.distress && state.distress.bodyId === body.id) {
    value += DISTRESS_DATA;
    state.scanFuel.set(body.id, DISTRESS_FUEL);
    state.distress = null;
    beacon = true;
    logEntry(state.log, 'event', 'Beacon answered', `The skiff's crew is safe and its hold is generous: +${DISTRESS_DATA} Data and +${DISTRESS_FUEL} fuel in salvage, on top of the find.`, 0);
  }

  state.scanValue.set(body.id, value);
  const entry = logEntry(state.log, 'find', f.title, f.text, 0);
  entry.bodyId = body.id;
  recompute();
  sfx.scan();
  spawnBurst(state.fx, body.x, body.y, {
    count: 22, color: f.rarity === 'legendary' ? '#ff8fd1' : f.rarity === 'rare' ? '#ffd166' : '#7dffb0',
    speed: 150, life: 0.9, size: 2.2,
  });
  setBanner(
    `${f.rarity.toUpperCase()} FIND — ${f.title.toUpperCase()}`,
    beacon ? `Beacon salvage included: worth +${value} Data. Log & harvest to bank it.` : `Worth +${value} Data. Log & harvest to bank it.`,
    '#7dffb0');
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
  const gained = state.scanValue.has(body.id) ? state.scanValue.get(body.id) : f.data;
  const fuelGain = (f.fuel || 0) + (state.scanFuel.get(body.id) || 0);
  state.fuel = Math.min(100, state.fuel + fuelGain);
  const entry = logEntry(state.log, 'note', `Logged: ${f.title}`, fuelGain > 0
    ? `Banked +${gained} Data and refined +${fuelGain} fuel from what was found here.`
    : `Banked +${gained} Data. The find is in the log for good.`, gained);
  entry.bodyId = body.id;
  recompute();
  sfx.harvest(f.rarity === 'rare' || f.rarity === 'legendary');
  spawnBurst(state.fx, body.x, body.y, { count: 16, color: '#ffd166', speed: 110, life: 0.7, size: 2 });
  setBanner('LOGGED & HARVESTED', `+${gained} Data${fuelGain > 0 ? `, +${fuelGain} fuel` : ''}. Total Data ${state.data}.`, '#7dffb0');
}

function startScoop() {
  const body = state.currentBody;
  if (!body || !body.find.scoop || state.phase !== 'play' || !state.scanned.has(body.id)) return;
  state.phase = 'scoop';
  state.scoop = { bandY: 420, progress: 0, outTime: 0, dir: 1 };
  state.scoopTick = 0;
  setBanner('FUEL SCOOP — HOLD THE STREAM', 'Steer with ↑ / ↓ or W / S. Stay inside the amber band.', '#ffd166');
  sfx.click();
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
  state.ship.thrust = true;

  const inBand = Math.abs(state.ship.y - s.bandY) < 45;
  if (inBand) {
    s.progress += dt / SCOOP_TIME;
    s.outTime = Math.max(0, s.outTime - dt * 2);
    state.fuel = Math.min(100, state.fuel + (SCOOP_GAIN / SCOOP_TIME) * dt);
    spawnSpray(state.fx, state.ship.x, state.ship.y);
    state.scoopTick += dt;
    if (state.scoopTick > 0.55) { state.scoopTick = 0; sfx.scoopTick(); }
  } else {
    s.outTime += dt;
    if (s.outTime > 1.2 && s.outTime - dt <= 1.2) sfx.warning();
    if (s.outTime > SCOOP_TOLERANCE) {
      state.fuel = Math.max(0, state.fuel - 8);
      state.shake = 13;
      spawnBurst(state.fx, state.ship.x, state.ship.y, { count: 26, color: '#ff8a5c', speed: 190, life: 0.8, size: 2.4, layer: 'top' });
      sfx.hullScare();
      logEntry(state.log, 'warning', 'Hull scare in the storm', 'The Pelita tumbled out of the stream and took a beating. Scoop aborted.', 0);
      setBanner('HULL SCARE — SCOOP ABORTED', 'Out of the stream too long. −8 fuel. Try again when ready.', '#ff8f8f');
      state.phase = 'play';
      state.scoop = null;
      state.ship.thrust = false;
      return;
    }
  }
  if (s.progress >= 1) {
    state.fuel = Math.min(100, state.fuel + 10);
    logEntry(state.log, 'find', 'Full scoop at Orun', `Storm hydrogen refined: tanks topped up. Fuel now ${Math.round(state.fuel)}.`, 0);
    setBanner('SCOOP COMPLETE', `Tanks refilled — fuel ${Math.round(state.fuel)}.`, '#7dffb0');
    sfx.scoopDone();
    spawnBurst(state.fx, state.ship.x, state.ship.y, { count: 24, color: '#ffd166', speed: 140, life: 0.9, size: 2.2, layer: 'top' });
    state.phase = 'play';
    state.scoop = null;
    state.ship.thrust = false;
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
      sfx.warning();
    }
    return;
  }
  endGame('stranded');
}

function restart() {
  const keepMuted = state.muted;
  state = freshState();
  state.muted = keepMuted;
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
    state.timeSec = 20; // Comet Ansa rides high on its ellipse in the cover shot
    const nim = bodyById('nim');
    state.distress = { bodyId: 'nim', bodyName: nim.name, expiresDay: 7, daysLeft: 2 };
    state.log.day = 3;
    const e1 = logEntry(state.log, 'find', 'Listening-post ruins', 'Day 3 — Ruins of a listening post on Vess. Someone left in a hurry; the dishes still track a dead star.', 25);
    e1.bodyId = 'vess';
    state.log.day = 4;
    const e2 = logEntry(state.log, 'find', 'Buried riverbed', 'Day 4 — A riverbed under Keth\u2019s dunes, dry for a million years. The sand remembers water.', 25);
    e2.bodyId = 'keth';
    const e3 = logEntry(state.log, 'event', 'Distress beacon — Nim', 'A beacon is calling from Nim: a prospector\u2019s skiff, out of fuel and patient about it. Answer within 4 days for salvage.', 0);
    e3.bodyId = 'nim';
    state.scanned.add('vess');
    state.scanned.add('keth');
    state.harvested.add('vess');
    state.harvested.add('keth');
    state.harvested.add('ilo');
    state.scanned.add('ilo');
    state.log.day = 5;
    // A comet-bright trail of embers along the course line.
    for (let i = 0; i < 26; i++) {
      const f = i / 26;
      spawnBurst(state.fx, 250 - Math.cos(state.ship.angle) * f * 120, 330 - Math.sin(state.ship.angle) * f * 120,
        { count: 1, color: '#ffc46b', speed: 8, life: 2.5, size: 2 });
    }
  } else if (mode === 'find') {
    const d = bodyById('derelict');
    state.ship = { x: d.x + 70, y: d.y - 40, angle: Math.PI * 0.8, thrust: false };
    state.currentBody = d;
    state.berth = null;
    state.fuel = 54;
    state.scanned.add('derelict');
    state.scanPulse = { x: d.x, y: d.y, startedAt: performance.now() - 200 };
    spawnBurst(state.fx, d.x, d.y, { count: 24, color: '#ff8fd1', speed: 150, life: 2.2, size: 2.4 });
    state.log.day = 3;
    const e1 = logEntry(state.log, 'find', 'Listening-post ruins', 'Day 3 — Ruins of a listening post on Vess. Someone left in a hurry.', 25);
    e1.bodyId = 'vess';
    state.log.day = 7;
    const e2 = logEntry(state.log, 'find', 'The derelict SV Lumen', 'Day 7 — The derelict SV Lumen, adrift for forty years. Her log ends mid-sentence: \u201cThe Veil is not empty.\u201d', 80);
    e2.bodyId = 'derelict';
    state.log.day = 7;
    setBanner('LEGENDARY FIND — THE DERELICT SV LUMEN', 'Worth +80 Data. Log & harvest to bank it.', '#ff8fd1');
    state.banner.pinned = true; // held for the screenshot
  } else if (mode === 'scoop') {
    const o = bodyById('orun');
    state.ship = { x: 430, y: 420, angle: 0, thrust: true };
    state.currentBody = o;
    state.fuel = 41;
    state.scanned.add('orun');
    for (let i = 0; i < 20; i++) spawnSpray(state.fx, 430, 420);
    state.log.day = 5;
    const e1 = logEntry(state.log, 'find', 'The Great Storm of Orun', 'Day 5 — Orun\u2019s storm has raged for centuries. Its upper clouds are thick with harvestable hydrogen.', 45);
    e1.bodyId = 'orun';
    state.log.day = 5;
    state.phase = 'scoop';
    state.scoop = { bandY: 420, progress: 0.55, outTime: 0, dir: 1, hold: true };
    setBanner('FUEL SCOOP — HOLD THE STREAM', 'Steer with ↑ / ↓ or W / S. Stay inside the amber band.', '#ffd166');
    state.banner.pinned = true; // held for the screenshot
  } else if (mode === 'end') {
    for (const id of MAJOR_IDS) state.scanned.add(id);
    for (const b of BODIES) {
      if (['ilo', 'vess', 'keth', 'hald', 'derelict', 'anomaly', 'veil', 'orun', 'tal', 'pyre', 'echo'].includes(b.id)) {
        state.log.day = { ilo: 2, vess: 3, keth: 4, hald: 4, orun: 5, tal: 6, derelict: 7, echo: 7, anomaly: 8, pyre: 9, veil: 9 }[b.id];
        const e = logEntry(state.log, 'find', b.find.title, b.find.text, b.find.data);
        e.bodyId = b.id;
        state.scanned.add(b.id);
        state.harvested.add(b.id);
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
  state.timeSec += dt;
  if (input.pressed.size > 0) unlockAudio();

  // Comet Ansa rides its ellipse; a berthed ship rides with it.
  const cp = cometPos(state.timeSec);
  comet.x = cp.x; comet.y = cp.y;
  comet.tail = { x: cp.vx, y: cp.vy };
  if (state.currentBody && state.currentBody.comet && state.berth) {
    state.ship.x = comet.x + state.berth.dx;
    state.ship.y = comet.y + state.berth.dy;
  }

  // The storm burns down in real time, whatever the phase.
  if (state.storm > 0) {
    state.storm = Math.max(0, state.storm - dt);
    if (state.storm === 0 && state.phase === 'play') {
      setBanner('THE STORM PASSES', 'The Veil is calm again. Burns are honest once more.', '#8fd8ff');
    }
  }
  if (state.distress) state.distress.daysLeft = Math.max(0, state.distress.expiresDay - state.log.day + 1);
  state.shake = Math.max(0, state.shake - dt * 26);
  updateParticles(state.fx, dt);

  // Hover tracking (map bodies + panel buttons).
  const mx = input.mouse.x, my = input.mouse.y;
  state.mouseX = mx; state.mouseY = my;
  state.hoverBody = null;
  state.hoverButton = null;
  state.hoverCost = null;
  if (mx >= 0 && mx < 860 && my > 58 && state.phase === 'play') {
    for (const b of BODIES) {
      if (Math.hypot(mx - b.x, my - b.y) < b.r + 14) { state.hoverBody = b; break; }
    }
    if (state.hoverBody) {
      state.hoverCost = state.currentBody && state.currentBody.id === state.hoverBody.id
        ? null
        : Math.ceil(distance(state.ship, state.hoverBody) * FUEL_PER_PX);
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
    unlockAudio();
    if (state.phase === 'title') {
      state.phase = 'play';
      sfx.click();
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
  if (wasPressed(input, 'm')) {
    state.muted = toggleMuted();
  }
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
      state.berth = null; // nudging off a moving berth lets the comet go
      state.fuel = Math.max(0, state.fuel - 1.2 * dt);
    } else {
      state.ship.thrust = state.travelling;
    }
  }

  // Engine embers while the drive burns.
  if (state.ship.thrust && (state.phase === 'play' || state.phase === 'scoop')) {
    spawnTrail(state.fx, state.ship.x, state.ship.y, state.ship.angle);
  }

  // Travel.
  if (state.phase === 'play' && state.travelling && state.targetBody && !state.holdCourse) {
    const t = state.targetBody;
    const dx = t.x - state.ship.x, dy = t.y - state.ship.y;
    const dist = Math.hypot(dx, dy);
    const step = SHIP_SPEED * dt;
    const burnRate = state.storm > 0 ? STORM_BURN : 1;
    const burn = Math.min(dist, step) * FUEL_PER_PX * burnRate;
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

  // The scan pulse rides the comet if that is where the ship is berthed.
  if (state.scanPulse && state.currentBody && state.currentBody.comet) {
    state.scanPulse.x = comet.x;
    state.scanPulse.y = comet.y;
  }
  // Expire the scan pulse.
  if (state.scanPulse && now - state.scanPulse.startedAt > 2600) state.scanPulse = null;
  void now;
}

function draw(t) {
  ctx.save();
  if (state.shake > 0.3) {
    const s = state.shake;
    ctx.translate((Math.random() * 2 - 1) * s, (Math.random() * 2 - 1) * s);
  }
  drawBackground(ctx, stars, t);
  drawCometOrbit(ctx);
  for (const b of BODIES) {
    drawBody(ctx, b, t, state.hoverBody === b, false, state.scanned.has(b.id));
  }
  if (state.distress) {
    const target = bodyById(state.distress.bodyId);
    if (target) drawDistressMarker(ctx, target.x, target.y - target.r - 16, t);
  }
  drawParticles(ctx, state.fx, 'world');
  if (state.phase !== 'end') {
    drawShip(ctx, state.ship, t, state.targetBody);
  }
  if (state.scanPulse) drawScanPulse(ctx, state.scanPulse.x, state.scanPulse.y, t, state.scanPulse.startedAt);
  ctx.restore();

  drawVignette(ctx, state, t);
  drawHud(ctx, state);
  if (state.phase !== 'end' && state.phase !== 'title') drawPanel(ctx, state);
  if (state.phase === 'scoop') drawScoop(ctx, state, t);
  drawParticles(ctx, state.fx, 'top');
  if (state.phase === 'play') drawHoverTip(ctx, state);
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
      travelling: state.travelling, storm: Math.round(state.storm),
      distress: state.distress ? state.distress.bodyId : null,
      comet: { x: Math.round(comet.x), y: Math.round(comet.y) },
      particles: state.fx.list.length, muted: state.muted,
      scanned: [...state.scanned], harvested: [...state.harvested],
    };
  },
};

// Boot: honour a ?demo= hook for scripted screenshot states (the game's own code renders them).
const params = new URLSearchParams(location.search);
const demo = params.get('demo');
if (demo) applyDemo(demo);
requestAnimationFrame(frame);
