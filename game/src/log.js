// log.js — the Survey Log: every find the SV Pelita records, in flavour text.
// The log is the game's memory: discoveries, fuel notes and the story beats.

export function createLog() {
  return { entries: [], day: 1 };
}

export function logEntry(log, kind, title, text, data) {
  const entry = {
    day: log.day,
    kind,          // 'find' | 'note' | 'warning' | 'story'
    title,
    text,
    data: data || 0,
    time: Date.now(),
  };
  log.entries.push(entry);
  return entry;
}

// Advance the survey clock: a day passes roughly every two legs of travel.
export function advanceDay(log) {
  log.day += 1;
}

export function majorCount(log, majorIds) {
  const seen = new Set();
  for (const e of log.entries) {
    if (e.kind === 'find' && e.bodyId && majorIds.includes(e.bodyId)) seen.add(e.bodyId);
  }
  return seen.size;
}

export function totalData(log) {
  return log.entries.reduce((sum, e) => sum + (e.data || 0), 0);
}
