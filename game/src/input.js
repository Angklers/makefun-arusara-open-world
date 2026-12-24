// Keyboard + mouse input. Movement is WASD/arrows, Shift sprints,
// E interacts, Space (or mouse click) pulses the lantern, M/Tab opens
// the valley map, J the journal, P/Esc pauses, N mutes.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 640, y: 360, down: false, clicked: false };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['tab', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      e.preventDefault();
    }
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', () => { mouse.down = true; mouse.clicked = true; });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  return {
    mouse,
    // Movement vector in world axes, normalised; diagonals are not faster.
    vector() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      const len = Math.hypot(x, y) || 1;
      return { x: x / len, y: y / len, sprint: keys.has('shift') };
    },
    // True once per physical press; the main loop clears these each frame.
    wasPressed(key) {
      return pressed.has(key);
    },
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
