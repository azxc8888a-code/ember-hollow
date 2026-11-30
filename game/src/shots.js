// Deterministic screenshot scenes behind ?shot=title|day|build|night.
// Each scene sets up the real world state a short game would reach, then lets
// the real simulation run a few steps, so the frame is the game's own render.
import { STEP, WORLD } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function idle(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i++) world.step(STEP, { mx: 0, my: 0 }, false);
}

function placePlayerNear(world, type) {
  const s = world.state;
  // Pick a resource with clear ground to its south-west so the character
  // stands in the open in the frame instead of behind another canopy.
  let best = null; let bestScore = Infinity;
  for (const cand of s.resources) {
    if (cand.type !== type || cand.hp <= 0) continue;
    let neighbours = 0;
    for (const other of s.resources) {
      if (other === cand) continue;
      const dx = other.x - (cand.x - 48); const dy = other.y - (cand.y + 30);
      if (dx * dx + dy * dy < 95 * 95) neighbours += 1;
    }
    if (neighbours < bestScore) { bestScore = neighbours; best = cand; }
  }
  if (best) { s.player.x = best.x - 48; s.player.y = best.y + 30; s.player.face = 1; }
  return best;
}

export function stageShot(name, world) {
  const s = world.state;
  world.reset();

  if (name === 'day') {
    s.time = 26;
    const tree = placePlayerNear(world, 'tree');
    if (tree) tree.hp = 1;
    s.inv = { wood: 4, stone: 1, berry: 3, fiber: 2 };
    s.player.health = 88; s.player.hunger = 64;
    s.stats.gathered = 5;
    s.message = 'Gathered. Keep going before dark.'; s.messageT = 4;
    s.floaters.push({ x: s.player.x + 30, y: s.player.y - 44, text: '+2 wood', color: '#ffe9a8', t: 0.2 });
    idle(world, 0.4);
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'build') {
    s.time = 58;
    s.player.x = WORLD.width / 2; s.player.y = WORLD.height / 2 + 30;
    s.inv = { wood: 6, stone: 3, berry: 2, fiber: 1 };
    s.player.health = 76; s.player.hunger = 48;
    const cx = s.player.x + 46; const cy = s.player.y - 6;
    s.builds.push({ type: 'campfire', x: cx, y: cy, hp: 60, born: s.time });
    s.builds.push({ type: 'wall', x: cx - 64, y: cy - 42, hp: 90, born: s.time });
    s.builds.push({ type: 'wall', x: cx - 8, y: cy - 48, hp: 90, born: s.time });
    s.builds.push({ type: 'wall', x: cx + 48, y: cy - 42, hp: 90, born: s.time });
    s.builds.push({ type: 'torch', x: cx - 70, y: cy + 34, hp: 60, born: s.time });
    s.stats.built = 5; s.stats.gathered = 9;
    s.message = 'Campfire lit. Its light keeps gloomlings wary.'; s.messageT = 4;
    idle(world, 0.4);
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'night') {
    s.time = 104;
    s.player.x = WORLD.width / 2; s.player.y = WORLD.height / 2 + 20;
    s.inv = { wood: 2, stone: 0, berry: 1, fiber: 3 };
    s.player.health = 57; s.player.hunger = 31;
    const cx = s.player.x - 52; const cy = s.player.y + 16;
    s.builds.push({ type: 'campfire', x: cx, y: cy, hp: 60, born: s.time });
    s.builds.push({ type: 'wall', x: cx + 92, y: cy - 40, hp: 90, born: s.time });
    s.creatures.push({ x: s.player.x + 92, y: s.player.y - 34, hp: 68, attackCd: 0, flash: 0, wobble: 1.2, dead: false });
    s.creatures.push({ x: s.player.x + 128, y: s.player.y + 38, hp: 34, attackCd: 0, flash: 0, wobble: 3.4, dead: false });
    s.stats.kills = 1; s.stats.built = 2; s.stats.gathered = 11;
    s.message = 'A gloomling bites you! Click it to fight back.'; s.messageT = 4;
    idle(world, 0.25);
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'over') {
    s.time = 104;
    s.player.health = 0; s.over = true;
    s.day = 3;
    s.stats = { gathered: 21, built: 6, kills: 4, eaten: 5 };
    s.builds.push({ type: 'campfire', x: s.player.x + 44, y: s.player.y, hp: 60, born: s.time });
    return { screen: SCREEN_OVER, best: 3 };
  }

  // title (default)
  s.time = 30;
  idle(world, 0.5);
  return { screen: SCREEN_TITLE, best: 0 };
}
