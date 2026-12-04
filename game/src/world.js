// world.js — the Veil Cluster: every body, its place on the chart, and what a scan may find there.
// All names, flavour text and numbers are original to DRIFTLIGHT.

export const MAP_W = 860;   // chart area (left of the side panel)
export const MAP_H = 800;
export const START_FUEL = 100;
export const FUEL_PER_PX = 0.055; // fuel burned per pixel of travel
export const MAJOR_SITES = 6;     // discoveries that count toward survey completion

// Rarity weights what a find is worth and how the log colours it.
export const RARITY = {
  common:    { label: 'COMMON',    color: '#8fd8ff', data: 12 },
  uncommon:  { label: 'UNCOMMON',  color: '#7dffb0', data: 25 },
  rare:      { label: 'RARE',      color: '#ffd166', data: 45 },
  legendary: { label: 'LEGENDARY', color: '#ff8fd1', data: 80 },
};

// A body: id, name, kind, chart position, radius, palette, and the discovery waiting there.
export const BODIES = [
  { id: 'vess',   name: 'Vess',        kind: 'rocky',    x: 150, y: 150, r: 26, c1: '#b08968', c2: '#6b4a2f', crater: true,
    find: { rarity: 'uncommon', title: 'Listening-post ruins', text: 'Day 3 — Ruins of a listening post on Vess. Someone left in a hurry; the dishes still track a dead star.', data: 25 } },
  { id: 'vess2',  name: 'Vess II',     kind: 'rocky',    x: 255, y: 235, r: 20, c1: '#9c6644', c2: '#5a3a22', crater: true,
    find: { rarity: 'common', title: 'Basalt plains', text: 'Day 3 — Basalt plains, wind-scoured and empty. A good calibration point for the charts.', data: 12 } },
  { id: 'keth',   name: 'Keth',        kind: 'desert',   x: 420, y: 120, r: 30, c1: '#e0a458', c2: '#8a5a1e', crater: false,
    find: { rarity: 'uncommon', title: 'Buried riverbed', text: 'Day 4 — A riverbed under Keth\u2019s dunes, dry for a million years. The sand remembers water.', data: 25 } },
  { id: 'hald',   name: 'Haldor',      kind: 'ice',      x: 610, y: 170, r: 24, c1: '#bde0fe', c2: '#5a7fa6', crater: false, ice: true,
    find: { rarity: 'uncommon', title: 'Subglacial ocean', text: 'Day 4 — Cracks in Haldor\u2019s ice glow faintly blue. Something warm moves below. Ice here refines to fuel.', data: 25, fuel: 18 } },
  { id: 'orun',   name: 'Orun',        kind: 'gas',      x: 700, y: 380, r: 58, c1: '#f4a261', c2: '#b5651d', bands: true, storm: true,
    find: { rarity: 'rare', title: 'The Great Storm of Orun', text: 'Day 5 — Orun\u2019s storm has raged for centuries. Its upper clouds are thick with harvestable hydrogen.', data: 45, scoop: true } },
  { id: 'orun-m', name: 'Orun Minor',  kind: 'moon',     x: 585, y: 470, r: 14, c1: '#c9c9c9', c2: '#6e6e6e', crater: true,
    find: { rarity: 'common', title: 'Impact glass fields', text: 'Day 5 — Glass fields where meteor strikes fused the regolith. Pretty, and worth cataloguing.', data: 12 } },
  { id: 'tal',    name: 'Tal',         kind: 'ringed',   x: 350, y: 470, r: 40, c1: '#e9c46a', c2: '#7a5c1e', rings: true,
    find: { rarity: 'rare', title: 'Ring shepherds', text: 'Day 6 — Tal\u2019s rings are held in place by three shepherd moons no chart ever named. Until now.', data: 45 } },
  { id: 'tal-m',  name: 'Tal\u2019s Eye', kind: 'moon',     x: 470, y: 560, r: 13, c1: '#a8dadc', c2: '#457b9d', crater: false,
    find: { rarity: 'common', title: 'Frozen methane lakes', text: 'Day 6 — Methane lakes, frozen solid, mirror the stars. The crew would have loved this one.', data: 12 } },
  { id: 'derelict', name: 'Derelict',  kind: 'wreck',    x: 180, y: 560, r: 18, c1: '#8d99ae', c2: '#2b2d42', wreck: true,
    find: { rarity: 'legendary', title: 'The derelict SV Lumen', text: 'Day 7 — The derelict SV Lumen, adrift for forty years. Her log ends mid-sentence: \u201cThe Veil is not empty.\u201d', data: 80, major: true } },
  { id: 'anomaly', name: 'Anomaly',    kind: 'anomaly',  x: 520, y: 300, r: 22, c1: '#ff8fd1', c2: '#7b2fbe', anomaly: true,
    find: { rarity: 'legendary', title: 'The Veil Anomaly', text: 'Day 8 — A point of light that answers scans with scans of its own. It knows we are here. Chart it and go.', data: 80, major: true } },
  { id: 'sable',  name: 'Sable',       kind: 'rocky',    x: 760, y: 620, r: 22, c1: '#6c757d', c2: '#343a40', crater: true,
    find: { rarity: 'common', title: 'Dust and silence', text: 'Day 8 — Sable offers dust, silence, and one very photogenic crater. Logged anyway.', data: 12 } },
  { id: 'nim',    name: 'Nim',         kind: 'ice',      x: 120, y: 330, r: 18, c1: '#caf0f8', c2: '#48cae4', crater: false, ice: true,
    find: { rarity: 'uncommon', title: 'Geyser fields', text: 'Day 5 — Nim\u2019s geysers throw ice a kilometre high. Meltwater here refines to fuel.', data: 25, fuel: 14 } },
  { id: 'pyre',   name: 'Pyre',        kind: 'volcanic', x: 640, y: 640, r: 26, c1: '#ff6d00', c2: '#3a0d00', crater: true,
    find: { rarity: 'rare', title: 'Eruption in progress', text: 'Day 9 — Pyre is erupting as we watch. Rivers of light, and minerals no refinery has seen.', data: 45 } },
  { id: 'veil',   name: 'Veil Gate',   kind: 'gate',     x: 430, y: 700, r: 20, c1: '#90e0ef', c2: '#023e8a', anomaly: true,
    find: { rarity: 'legendary', title: 'The Veil Gate', text: 'Day 9 — A ring of worked metal, older than any colony, humming at the cluster\u2019s edge. The survey\u2019s crown jewel.', data: 80, major: true } },
];

// Which bodies count as major survey sites (the six that complete the survey).
export const MAJOR_IDS = BODIES.filter((b) => b.find.major || ['orun', 'tal', 'pyre'].includes(b.id)).map((b) => b.id);

// Deterministic starfield for the chart background.
export function makeStars(count, seed) {
  let s = seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({ x: rnd() * MAP_W, y: rnd() * MAP_H, r: 0.4 + rnd() * 1.4, tw: rnd() * Math.PI * 2, sp: 0.3 + rnd() * 1.2 });
  }
  return stars;
}

export function bodyById(id) {
  return BODIES.find((b) => b.id === id);
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
