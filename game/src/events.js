// events.js — the Veil pushes back: mid-run surprises that force route decisions.
// A distress beacon pays well but expires; a solar storm makes every burn hurt.
// main.js owns the event state; this file owns the numbers, the words and the dice.

export const DISTRESS_DATA = 35;   // bonus Data for answering a distress beacon
export const DISTRESS_FUEL = 10;   // bonus fuel cells recovered at the beacon
export const DISTRESS_DAYS = 4;    // days (arrivals) the beacon stays lit
export const STORM_SECONDS = 25;   // how long a solar storm rages, in real seconds
export const STORM_BURN = 1.6;     // travel burn multiplier while the storm rages
export const STORM_CHANCE = 0.22;  // chance a storm breaks after an arrival, from day 3

// A tiny deterministic RNG (same LCG family as the starfield) so a run's luck is
// reproducible from its seed and the demo hooks stay stable.
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// Pick where a distress beacon lights up: an unscanned, non-major body that is not
// the guided first hop and not the comet (a moving rescue is nobody's friend).
// Returns the body, or null when the chart has nothing suitable left.
export function pickDistressTarget(bodies, scannedIds, currentId, rng) {
  const candidates = bodies.filter((b) =>
    !scannedIds.has(b.id) && !b.find.major && !b.find.teaser && !b.comet && b.id !== currentId);
  if (candidates.length === 0) return null;
  return candidates[Math.floor(rng() * candidates.length)];
}

export function distressTitle(body) {
  return `Distress beacon — ${body.name}`;
}

export function distressText(body) {
  return `A beacon is calling from ${body.name}: a prospector's skiff, out of fuel and patient about it. Answer within ${DISTRESS_DAYS} days and there is salvage in it — +${DISTRESS_DATA} Data, +${DISTRESS_FUEL} fuel.`;
}

export const STORM_TITLE = 'Solar storm';

export function stormText() {
  return `A solar storm rolls across the Veil. For ${STORM_SECONDS} seconds every burn costs ${(STORM_BURN * 100 - 100).toFixed(0)}% more — wait it out, or pay the sky its toll.`;
}
