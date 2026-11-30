// Boot and the one loop: fixed 1/60 s simulation steps, renderer paints the state.
// ?seed=N fixes the hollow. ?shot=title|day|build|night|over stages a screenshot
// scene, paints it twice and sets window.__shotReady for a screenshot tool.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUILD, EVENT_DENIED, EVENT_EAT, EVENT_GATHER, EVENT_HIT, EVENT_KILL, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* storage may be off */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, 1.25);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and berries before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const days = world.state.day;
    if (days > best) { best = days; saveBest(best); }
    sound.over();
    announce(`Game over. You survived to day ${days}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
  }

  function playEvents(events) {
    if (events & EVENT_GATHER) sound.gather();
    if (events & EVENT_EAT) sound.eat();
    if (events & EVENT_BUILD) sound.build();
    if (events & EVENT_KILL) sound.kill();
    else if (events & EVENT_HIT) sound.hit();
    if (events & EVENT_DENIED) sound.denied();
  }

  function step() {
    if (screen === SCREEN_TITLE) { world.step(STEP, { mx: 0, my: 0 }, true); return; }
    const move = input.move();
    const p = world.state.player;
    let interact = null;
    const click = input.takeInteract();
    if (click && click.near) interact = { x: p.x + p.face * 30, y: p.y };
    else if (click) interact = renderer.toWorld(click.x, click.y, world.state);
    else if (input.takeAttack()) interact = { x: p.x + p.face * 34, y: p.y };
    const buildKind = input.takeBuild();
    const buildAt = buildKind ? renderer.toWorld(input.mouse.x, input.mouse.y, world.state) : null;
    const events = world.step(STEP, {
      mx: move.mx, my: move.my,
      interact,
      eat: input.takeEat(),
      build: buildKind,
      buildAt,
    }, false);
    playEvents(events);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      // Consume queued one-shots so they do not fire on resume.
      input.takeInteract(); input.takeAttack(); input.takeEat(); input.takeBuild();
    }
    renderer.draw(world.state, screen, best, now / 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
  });

  announce('Ember Hollow. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
