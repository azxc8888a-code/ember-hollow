// Keyboard and mouse, read as plain state each frame plus one-shot actions.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let interactQueued = null; // {x, y} in screen pixels, converted by main
  let eatQueued = false;
  let buildQueued = null; // 'campfire' | 'wall' | 'torch'
  let attackQueued = false;
  const mouse = { x: 0, y: 0, inside: false };

  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === 'enter' || k === ' ') actions |= ACTION_CONFIRM;
    if (k === 'p' || k === 'escape') actions |= ACTION_PAUSE;
    if (k === 'q') eatQueued = true;
    if (k === 'e') interactQueued = { near: true };
    if (k === ' ' || k === 'j') attackQueued = true;
    if (k === '1') buildQueued = 'campfire';
    if (k === '2') buildQueued = 'wall';
    if (k === '3') buildQueued = 'torch';
  }
  function onKeyUp(e) { keys.delete(e.key.toLowerCase()); }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
    mouse.inside = true;
  }
  function onMouseDown(e) {
    onMouseMove(e);
    interactQueued = { x: mouse.x, y: mouse.y };
    actions |= ACTION_CONFIRM;
  }
  function onMouseLeave() { mouse.inside = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mouseleave', onMouseLeave);

  return {
    mouse,
    move() {
      let mx = 0; let my = 0;
      if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
      if (keys.has('d') || keys.has('arrowright')) mx += 1;
      if (keys.has('w') || keys.has('arrowup')) my -= 1;
      if (keys.has('s') || keys.has('arrowdown')) my += 1;
      return { mx, my };
    },
    takeActions() { const a = actions; actions = 0; return a; },
    takeInteract() { const v = interactQueued; interactQueued = null; return v; },
    takeAttack() { const v = attackQueued; attackQueued = false; return v; },
    takeEat() { const v = eatQueued; eatQueued = false; return v; },
    takeBuild() { const v = buildQueued; buildQueued = null; return v; },
  };
}
