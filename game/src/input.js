// Keyboard and mouse input: one job — turn keys into directions and edge-triggered actions.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GATHER = 4;
export const ACTION_BUILD = 8;
export const ACTION_EAT = 16;
export const ACTION_FLASH = 32;
export const ACTION_MENU_UP = 64;
export const ACTION_MENU_DOWN = 128;

const KEY_ACTIONS = {
  Space: ACTION_CONFIRM | ACTION_FLASH,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyE: ACTION_GATHER,
  KeyQ: ACTION_BUILD,
  KeyF: ACTION_EAT,
  ArrowUp: ACTION_MENU_UP,
  ArrowDown: ACTION_MENU_DOWN,
  KeyW: ACTION_MENU_UP,
  KeyS: ACTION_MENU_DOWN,
};

/** Create the input reader for the page's keyboard and the canvas's mouse. */
export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let clicked = false;

  function onKeyDown(event) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(event.code);
    queued |= KEY_ACTIONS[event.code] ?? 0;
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseDown() {
    clicked = true;
    queued |= ACTION_CONFIRM;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);

  function isDown(...codes) {
    return codes.some((code) => held.has(code));
  }

  return {
    /** -1, 0 or 1 on each axis, from WASD or the arrow keys. */
    direction() {
      const x = (isDown('KeyD', 'ArrowRight') ? 1 : 0) - (isDown('KeyA', 'ArrowLeft') ? 1 : 0);
      const y = (isDown('KeyS', 'ArrowDown') ? 1 : 0) - (isDown('KeyW', 'ArrowUp') ? 1 : 0);
      return { x, y };
    },
    /** Actions pressed since the last read; each press is reported exactly once. */
    takeActions() {
      const actions = queued | (clicked ? ACTION_CONFIRM : 0);
      queued = 0;
      clicked = false;
      return actions;
    },
    /** True while the named key (e.g. 'KeyE' for gathering) is held down. */
    held(code) {
      return held.has(code);
    },
    /** True while any movement key is held. */
    get moving() {
      return isDown('KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight');
    },
  };
}
