// particles.js — the feel layer: engine embers, scan sparks, harvest bursts,
// scoop spray and hull-scare debris. One small pool, two draw layers:
// 'world' particles sit under the ship; 'top' particles draw above overlays
// (the scoop storm dims the chart, but its spray should still sparkle).

export function createParticles() {
  return { list: [] };
}

const MAX_PARTICLES = 420;

// Spawn a radial burst of sparks/dots at (x, y).
export function spawnBurst(p, x, y, {
  count = 18, color = '#8fd8ff', speed = 130, life = 0.8, size = 2.2,
  gravity = 0, drag = 1.6, layer = 'world', spread = Math.PI * 2, dirAngle = 0,
} = {}) {
  for (let i = 0; i < count; i++) {
    if (p.list.length >= MAX_PARTICLES) return;
    const a = dirAngle + (Math.random() - 0.5) * spread;
    const v = speed * (0.3 + Math.random() * 0.9);
    p.list.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0, maxLife: life * (0.5 + Math.random() * 0.8),
      size: size * (0.6 + Math.random() * 0.8),
      color, gravity, drag, layer,
    });
  }
}

// One engine ember behind a thrusting ship (call every frame; it self-thins).
export function spawnTrail(p, x, y, angle) {
  if (p.list.length >= MAX_PARTICLES || Math.random() > 0.75) return;
  const bx = x - Math.cos(angle) * 16, by = y - Math.sin(angle) * 16;
  p.list.push({
    x: bx + (Math.random() - 0.5) * 5, y: by + (Math.random() - 0.5) * 5,
    vx: -Math.cos(angle) * 42 + (Math.random() - 0.5) * 22,
    vy: -Math.sin(angle) * 42 + (Math.random() - 0.5) * 22,
    life: 0, maxLife: 0.45 + Math.random() * 0.3,
    size: 1.6 + Math.random() * 1.6,
    color: Math.random() > 0.4 ? '#ffc46b' : '#ff8a3c',
    gravity: 0, drag: 2.2, layer: 'world',
  });
}

// Scoop spray: hydrogen streaming past the hull while the ship holds the band.
export function spawnSpray(p, x, y) {
  if (p.list.length >= MAX_PARTICLES || Math.random() > 0.6) return;
  p.list.push({
    x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 10,
    vx: -160 - Math.random() * 120, vy: (Math.random() - 0.5) * 30,
    life: 0, maxLife: 0.5 + Math.random() * 0.4,
    size: 1.4 + Math.random() * 1.8,
    color: Math.random() > 0.5 ? '#ffd166' : '#f4a261',
    gravity: 0, drag: 0.4, layer: 'top',
  });
}

export function updateParticles(p, dt) {
  const list = p.list;
  for (let i = list.length - 1; i >= 0; i--) {
    const q = list[i];
    q.life += dt;
    if (q.life >= q.maxLife) { list.splice(i, 1); continue; }
    const damp = Math.max(0, 1 - q.drag * dt);
    q.vx *= damp;
    q.vy = q.vy * damp + q.gravity * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
  }
}

export function drawParticles(ctx, p, layer) {
  for (const q of p.list) {
    if (q.layer !== layer) continue;
    const fade = 1 - q.life / q.maxLife;
    ctx.globalAlpha = fade * 0.9;
    ctx.fillStyle = q.color;
    ctx.beginPath();
    ctx.arc(q.x, q.y, q.size * (0.5 + fade * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function clearParticles(p) {
  p.list.length = 0;
}
