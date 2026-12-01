/* Keyboard and mouse: held movement keys, clicks in world space, and
   the single-key shortcuts for eating, torches, crafting and pausing. */

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false },
    onClick: null,
    onKey: null,
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const mapped = KEYMAP[event.code];
    if (mapped) {
      input.keys.add(mapped);
      event.preventDefault();
    }
    if (input.onKey) input.onKey(event.code);
  });
  window.addEventListener('keyup', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) input.keys.delete(mapped);
  });
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    input.mouse.down = true;
    if (input.onClick) input.onClick(input.mouse.x, input.mouse.y);
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return input;
}
