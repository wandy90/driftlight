// audio.js — every sound in DRIFTLIGHT is synthesized live with WebAudio:
// no audio files, no assets, nothing to load. Short envelopes, quiet levels —
// the blips are there to make a scan answer and a discovery land, not to sing.
// All calls are failure-proof: if audio is unavailable the game plays on in silence.

let actx = null;
let muted = false;

function ensureContext() {
  try {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  } catch {
    return null;
  }
}

// Call from the first real user gesture (click or key) so the context may start.
export function unlockAudio() {
  ensureContext();
}

export function toggleMuted() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

// One oscillator blip with a soft exponential decay. `slideTo` bends the pitch.
function tone(freq, dur, { type = 'sine', vol = 0.12, delay = 0, slideTo = null } = {}) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  try {
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch {
    // A failed blip must never break the game loop.
  }
}

export const sfx = {
  click() { tone(660, 0.07, { type: 'triangle', vol: 0.08 }); },
  setCourse() { tone(220, 0.22, { type: 'sawtooth', vol: 0.05, slideTo: 440 }); },
  arrive() { tone(520, 0.14, { type: 'triangle', vol: 0.1 }); tone(780, 0.18, { type: 'triangle', vol: 0.09, delay: 0.09 }); },
  scan() { tone(300, 0.5, { type: 'sine', vol: 0.12, slideTo: 1200 }); tone(150, 0.5, { type: 'sine', vol: 0.06, slideTo: 600 }); },
  harvest(rare) { tone(523, 0.16, { type: 'triangle', vol: 0.11 }); tone(659, 0.16, { type: 'triangle', vol: 0.11, delay: 0.08 }); tone(rare ? 1046 : 784, 0.26, { type: 'triangle', vol: 0.12, delay: 0.16 }); },
  warning() { tone(180, 0.2, { type: 'square', vol: 0.07 }); tone(180, 0.2, { type: 'square', vol: 0.07, delay: 0.24 }); },
  event() { tone(880, 0.12, { type: 'sine', vol: 0.1 }); tone(880, 0.12, { type: 'sine', vol: 0.1, delay: 0.18 }); tone(1174, 0.2, { type: 'sine', vol: 0.1, delay: 0.36 }); },
  scoopTick() { tone(980, 0.05, { type: 'sine', vol: 0.05 }); },
  scoopDone() { tone(587, 0.15, { type: 'triangle', vol: 0.11 }); tone(880, 0.3, { type: 'triangle', vol: 0.11, delay: 0.1 }); },
  hullScare() { tone(120, 0.4, { type: 'sawtooth', vol: 0.12, slideTo: 50 }); },
  end(win) {
    if (win) { tone(523, 0.3, { type: 'triangle', vol: 0.11 }); tone(659, 0.3, { type: 'triangle', vol: 0.11, delay: 0.15 }); tone(784, 0.45, { type: 'triangle', vol: 0.12, delay: 0.3 }); }
    else { tone(392, 0.4, { type: 'sine', vol: 0.1 }); tone(330, 0.6, { type: 'sine', vol: 0.1, delay: 0.25 }); }
  },
};
