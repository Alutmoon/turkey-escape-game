// Keyboard and mouse input, kept as a plain state object the world reads each
// step. Keys are tracked by code so layouts do not matter, and every press is
// also kept as an edge (pressed this step) for jumps and menu confirms.

const JUMP_CODES = new Set(['Space', 'ArrowUp', 'KeyW']);
const DUCK_CODES = new Set(['ArrowDown', 'KeyS']);
const SPRINT_CODES = new Set(['ArrowRight', 'ShiftLeft', 'ShiftRight']);
const SLOW_CODES = new Set(['ArrowLeft', 'KeyA']);
const START_CODES = new Set(['Enter', 'Space']);
const RESTART_CODES = new Set(['KeyR', 'Enter', 'Space']);

export function createInput() {
  const input = {
    held: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: false },
    attach(canvas) {
      window.addEventListener('keydown', (event) => {
        if (JUMP_CODES.has(event.code) || DUCK_CODES.has(event.code) || event.code === 'Space') {
          event.preventDefault();
        }
        if (!event.repeat) input.pressed.add(event.code);
        input.held.add(event.code);
      });
      window.addEventListener('keyup', (event) => {
        input.held.delete(event.code);
      });
      window.addEventListener('blur', () => {
        input.held.clear();
      });
      canvas.addEventListener('pointerdown', (event) => {
        const rect = canvas.getBoundingClientRect();
        input.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
        input.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
        input.mouse.clicked = true;
        input.pressed.add('Pointer');
      });
    },
    get jump() {
      return [...JUMP_CODES].some((code) => input.held.has(code));
    },
    get jumpPressed() {
      return [...JUMP_CODES].some((code) => input.pressed.has(code)) || input.pressed.has('Pointer');
    },
    get duck() {
      return [...DUCK_CODES].some((code) => input.held.has(code));
    },
    get sprint() {
      return [...SPRINT_CODES].some((code) => input.held.has(code));
    },
    get slow() {
      return [...SLOW_CODES].some((code) => input.held.has(code));
    },
    get startPressed() {
      return [...START_CODES].some((code) => input.pressed.has(code)) || input.pressed.has('Pointer');
    },
    get restartPressed() {
      return [...RESTART_CODES].some((code) => input.pressed.has(code)) || input.pressed.has('Pointer');
    },
    get pausePressed() {
      return input.pressed.has('KeyP');
    },
    get mutePressed() {
      return input.pressed.has('KeyM');
    },
    /** Call at the end of every step: edges live for one step only. */
    endStep() {
      input.pressed.clear();
      input.mouse.clicked = false;
    },
  };
  return input;
}
