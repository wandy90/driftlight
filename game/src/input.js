// input.js — mouse + keyboard input for DRIFTLIGHT.
// Click a body to set course; buttons are DOM/canvas hot-zones handled by main.js.
// Arrow keys / WASD nudge the ship (and steer inside the fuel scoop); Space scans, Enter logs & harvests.

export function createInput(canvas) {
  const input = {
    mouse: { x: -1, y: -1, clicked: null, hover: null },
    keys: new Set(),
    pressed: new Set(), // keys pressed since last frame (edge-triggered)
  };

  function canvasPos(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (canvas.width / rect.width),
      y: (ev.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('mousemove', (ev) => {
    const p = canvasPos(ev);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });

  canvas.addEventListener('click', (ev) => {
    const p = canvasPos(ev);
    input.mouse.clicked = p;
  });

  window.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) ev.preventDefault();
    if (!ev.repeat) input.pressed.add(k);
    input.keys.add(k);
  });
  window.addEventListener('keyup', (ev) => {
    input.keys.delete(ev.key.toLowerCase());
  });
  window.addEventListener('blur', () => input.keys.clear());

  return input;
}

// Consume one edge-triggered key press (true once per physical press).
export function wasPressed(input, key) {
  if (input.pressed.has(key)) {
    input.pressed.delete(key);
    return true;
  }
  return false;
}

export function consumeClick(input) {
  const c = input.mouse.clicked;
  input.mouse.clicked = null;
  return c;
}
