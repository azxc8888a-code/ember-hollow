// Ember Hollow's simulation: no DOM, no canvas. A fixed-step world the renderer
// only reads, which is also what lets the screenshot scenes play the real rules.
import { CREATURE, CYCLE, DAY_END, NIGHT_END, PLAYER, RECIPES, WORLD } from './config.js';

export const EVENT_GATHER = 1;
export const EVENT_EAT = 2;
export const EVENT_BUILD = 4;
export const EVENT_HIT = 8;
export const EVENT_KILL = 16;
export const EVENT_OVER = 32;
export const EVENT_DENIED = 64;

export const RES_TREE = 'tree';
export const RES_ROCK = 'rock';
export const RES_BUSH = 'bush';
export const RES_GRASS = 'grass';

const RES_HP = { tree: 3, rock: 3, bush: 2, grass: 1 };
const RES_YIELD = {
  tree: { wood: 2 },
  rock: { stone: 2 },
  bush: { berry: 2 },
  grass: { fiber: 1 },
};

function dist2(ax, ay, bx, by) {
  const dx = ax - bx; const dy = ay - by;
  return dx * dx + dy * dy;
}

export function phaseOf(time) {
  if (time < DAY_END) return 'day';
  if (time < NIGHT_END) return 'night';
  return 'dawn';
}

/** 0 at noon-bright, 1 in deep night. Smooth enough for the renderer's sky. */
export function darknessOf(time) {
  if (time < 62) return 0;
  if (time < DAY_END) return (time - 62) / (DAY_END - 62) * 0.85;
  if (time < 128) return 0.85;
  if (time < CYCLE) return 0.85 * (1 - (time - 128) / (CYCLE - 128));
  return 0;
}

export function createWorld(random) {
  const state = {
    time: 18,
    day: 1,
    over: false,
    player: { x: WORLD.width / 2, y: WORLD.height / 2, vx: 0, vy: 0, face: 1, health: PLAYER.maxHealth, hunger: 82, attackCd: 0, hurtT: 0, swingT: 0 },
    inv: { wood: 0, stone: 0, berry: 1, fiber: 0 },
    resources: [],
    builds: [],
    creatures: [],
    floaters: [],
    message: '',
    messageT: 0,
    spawnT: 4,
    stats: { gathered: 0, built: 0, kills: 0, eaten: 0 },
    pond: { x: WORLD.width * 0.72, y: WORLD.height * 0.30, rx: 210, ry: 120 },
  };

  function scatter(type, count, minGap) {
    let placed = 0; let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const x = random.range(60, WORLD.width - 60);
      const y = random.range(60, WORLD.height - 60);
      if (dist2(x, y, state.player.x, state.player.y) < 110 * 110) continue;
      if (dist2(x, y, state.pond.x, state.pond.y) < 230 * 230) continue;
      let ok = true;
      for (const r of state.resources) if (dist2(x, y, r.x, r.y) < minGap * minGap) { ok = false; break; }
      if (!ok) continue;
      state.resources.push({ type, x, y, hp: RES_HP[type], maxHp: RES_HP[type], sway: random.range(0, 6.28), respawn: 0 });
      placed += 1;
    }
  }

  function reset() {
    state.time = 18; state.day = 1; state.over = false;
    state.player.x = WORLD.width / 2; state.player.y = WORLD.height / 2;
    state.player.health = PLAYER.maxHealth; state.player.hunger = 82;
    state.player.attackCd = 0; state.player.hurtT = 0; state.player.swingT = 0; state.player.face = 1;
    state.inv = { wood: 0, stone: 0, berry: 1, fiber: 0 };
    state.resources = []; state.builds = []; state.creatures = []; state.floaters = [];
    state.message = 'Gather wood and berries before dark.'; state.messageT = 6;
    state.spawnT = 4;
    state.stats = { gathered: 0, built: 0, kills: 0, eaten: 0 };
    scatter(RES_TREE, 46, 64);
    scatter(RES_ROCK, 24, 70);
    scatter(RES_BUSH, 26, 60);
    scatter(RES_GRASS, 34, 44);
  }

  function say(text) { state.message = text; state.messageT = 4.5; }
  function float(x, y, text, color) { state.floaters.push({ x, y, text, color, t: 0 }); }

  function nearestResource(x, y, range) {
    let best = null; let bestD = range * range;
    for (const r of state.resources) {
      if (r.hp <= 0) continue;
      const d = dist2(x, y, r.x, r.y);
      if (d < bestD) { bestD = d; best = r; }
    }
    return best;
  }

  function gatherAt(tx, ty) {
    const p = state.player;
    const r = nearestResource(tx, ty, 9999);
    if (!r || dist2(p.x, p.y, r.x, r.y) > PLAYER.gatherRange * PLAYER.gatherRange) { say('Walk closer, then click a tree, rock or bush.'); return EVENT_DENIED; }
    if (p.attackCd > 0) return 0;
    p.attackCd = PLAYER.attackCooldown; p.swingT = 0.22;
    p.face = r.x >= p.x ? 1 : -1;
    r.hp -= 1;
    if (r.hp > 0) { float(r.x, r.y - 34, 'thock', '#e8f3d8'); return EVENT_GATHER; }
    const gain = RES_YIELD[r.type];
    for (const [k, v] of Object.entries(gain)) state.inv[k] += v;
    if (r.type === RES_TREE && random.next() < 0.35) state.inv.berry += 1;
    state.stats.gathered += 1;
    float(r.x, r.y - 40, Object.entries(gain).map(([k, v]) => `+${v} ${k}`).join(' '), '#ffe9a8');
    say(r.type === RES_BUSH ? 'Berries picked. Press Q to eat one.' : 'Gathered. Keep going before dark.');
    r.respawn = r.type === RES_TREE ? 55 : 38;
    return EVENT_GATHER;
  }

  function attackAt(tx, ty) {
    const p = state.player;
    if (p.attackCd > 0) return 0;
    let best = null; let bestD = PLAYER.attackRange * PLAYER.attackRange;
    for (const c of state.creatures) {
      const d = dist2(tx, ty, c.x, c.y);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (!best) return gatherAt(tx, ty);
    p.attackCd = PLAYER.attackCooldown; p.swingT = 0.22;
    p.face = best.x >= p.x ? 1 : -1;
    best.hp -= PLAYER.attackDamage;
    best.flash = 0.18;
    const push = 26;
    const d = Math.max(1, Math.hypot(best.x - p.x, best.y - p.y));
    best.x += ((best.x - p.x) / d) * push; best.y += ((best.y - p.y) / d) * push;
    if (best.hp <= 0) {
      best.dead = true;
      state.stats.kills += 1;
      state.inv.fiber += 1;
      if (random.next() < 0.5) state.inv.berry += 1;
      float(best.x, best.y - 30, 'gloomling down +fiber', '#c9f2ff');
      return EVENT_KILL;
    }
    return EVENT_HIT;
  }

  function eat() {
    const p = state.player;
    if (state.inv.berry <= 0) { say('No berries. Pick a berry bush first.'); return EVENT_DENIED; }
    if (p.hunger > 96) { say('You are full for now.'); return EVENT_DENIED; }
    state.inv.berry -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 26);
    p.health = Math.min(PLAYER.maxHealth, p.health + 4);
    state.stats.eaten += 1;
    float(p.x, p.y - 42, '+26 hunger', '#ffd7e6');
    say('You eat a handful of berries.');
    return EVENT_EAT;
  }

  function canAfford(cost) { return Object.entries(cost).every(([k, v]) => state.inv[k] >= v); }
  function pay(cost) { for (const [k, v] of Object.entries(cost)) state.inv[k] -= v; }

  function build(kind, tx, ty) {
    const recipe = RECIPES[kind];
    if (!recipe) return EVENT_DENIED;
    if (!canAfford(recipe.cost)) {
      say(`${recipe.label} needs ${Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ')}.`);
      return EVENT_DENIED;
    }
    const p = state.player;
    let x = tx; let y = ty;
    if (dist2(p.x, p.y, x, y) > 130 * 130) { x = p.x + p.face * 44; y = p.y + 10; }
    x = Math.max(36, Math.min(WORLD.width - 36, x));
    y = Math.max(36, Math.min(WORLD.height - 36, y));
    for (const b of state.builds) if (dist2(x, y, b.x, b.y) < 34 * 34) { say('Too close to something you built.'); return EVENT_DENIED; }
    pay(recipe.cost);
    state.builds.push({ type: kind, x, y, hp: kind === 'wall' ? 90 : 60, born: state.time });
    state.stats.built += 1;
    float(x, y - 44, recipe.label, '#ffe9a8');
    say(kind === 'campfire' ? 'Campfire lit. Its light keeps gloomlings wary and heals you nearby.' : `${recipe.label} built.`);
    return EVENT_BUILD;
  }

  function spawnCreature() {
    const p = state.player;
    const angle = random.range(0, Math.PI * 2);
    const dist = random.range(320, 460);
    const x = Math.max(30, Math.min(WORLD.width - 30, p.x + Math.cos(angle) * dist));
    const y = Math.max(30, Math.min(WORLD.height - 30, p.y + Math.sin(angle) * dist));
    state.creatures.push({ x, y, hp: CREATURE.maxHealth, attackCd: 0, flash: 0, wobble: random.range(0, 6.28), dead: false });
  }

  function blockedByWall(x, y, radius) {
    for (const b of state.builds) {
      if (b.type !== 'wall') continue;
      if (Math.abs(x - b.x) < 24 + radius && Math.abs(y - b.y) < 16 + radius) return true;
    }
    return false;
  }

  function nearCampfire(x, y) {
    for (const b of state.builds) if (b.type === 'campfire' && dist2(x, y, b.x, b.y) < 120 * 120) return true;
    return false;
  }

  /**
   * Advance the world. `input` is {mx, my, interact:{x,y}|null, eat, build, buildAt:{x,y}|null}.
   * Returns an event bitmask for sound and announcements.
   */
  function step(dt, input, attract) {
    if (state.over) return EVENT_OVER;
    let events = 0;
    const p = state.player;

    // Clock
    state.time += dt;
    if (state.time >= CYCLE) { state.time -= CYCLE; state.day += 1; say(`Day ${state.day} dawns. You survived the night.`); }
    const phase = phaseOf(state.time);

    // Movement
    if (!attract) {
      let mx = input.mx; let my = input.my;
      const len = Math.hypot(mx, my);
      if (len > 0) { mx /= len; my /= len; p.face = mx !== 0 ? Math.sign(mx) : p.face; }
      const nx = Math.max(24, Math.min(WORLD.width - 24, p.x + mx * PLAYER.speed * dt));
      const ny = Math.max(24, Math.min(WORLD.height - 24, p.y + my * PLAYER.speed * dt));
      if (!blockedByWall(nx, p.y, PLAYER.radius)) p.x = nx;
      if (!blockedByWall(p.x, ny, PLAYER.radius)) p.y = ny;
    }

    if (p.attackCd > 0) p.attackCd -= dt;
    if (p.swingT > 0) p.swingT -= dt;
    if (p.hurtT > 0) p.hurtT -= dt;

    // Actions
    if (!attract && input.interact) events |= attackAt(input.interact.x, input.interact.y);
    if (!attract && input.eat) events |= eat();
    if (!attract && input.build) events |= build(input.build, input.buildAt ? input.buildAt.x : p.x + p.face * 44, input.buildAt ? input.buildAt.y : p.y + 10);

    // Hunger and health
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerPerSecond * dt);
    if (p.hunger <= 0) { p.health -= PLAYER.starveDamagePerSecond * dt; if (random.next() < dt * 0.4) say('Starving! Eat berries (Q).'); }
    else if (p.hunger > 45) p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.regenPerSecond * dt);
    if (nearCampfire(p.x, p.y)) p.health = Math.min(PLAYER.maxHealth, p.health + 2.2 * dt);

    // Resources regrow
    for (const r of state.resources) {
      if (r.hp <= 0 && r.respawn > 0) { r.respawn -= dt; if (r.respawn <= 0) r.hp = r.maxHp; }
    }

    // Creatures: only out at night (and a little at dusk's edge)
    if (phase === 'night') {
      state.spawnT -= dt;
      if (state.spawnT <= 0 && state.creatures.filter((c) => !c.dead).length < CREATURE.maxAtOnce) {
        spawnCreature();
        state.spawnT = CREATURE.spawnIntervalNight * random.range(0.7, 1.3);
        say('Something rustles in the dark…');
      }
    } else {
      for (const c of state.creatures) c.dead = true;
    }
    for (const c of state.creatures) {
      if (c.dead) continue;
      if (c.flash > 0) c.flash -= dt;
      if (c.attackCd > 0) c.attackCd -= dt;
      c.wobble += dt * 6;
      const wary = nearCampfire(c.x, c.y) && dist2(c.x, c.y, p.x, p.y) > 70 * 70;
      const dx = p.x - c.x; const dy = p.y - c.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const speed = wary ? CREATURE.speed * 0.35 : CREATURE.speed;
      const nx = c.x + (dx / d) * speed * dt;
      const ny = c.y + (dy / d) * speed * dt;
      if (!blockedByWall(nx, c.y, CREATURE.radius)) c.x = nx;
      if (!blockedByWall(c.x, ny, CREATURE.radius)) c.y = ny;
      if (d < PLAYER.radius + CREATURE.radius + 6 && c.attackCd <= 0) {
        c.attackCd = CREATURE.attackCooldown;
        p.health -= CREATURE.damage;
        p.hurtT = 0.35;
        events |= EVENT_HIT;
        float(p.x, p.y - 44, `-${CREATURE.damage}`, '#ff9d9d');
        say('A gloomling bites you! Click it or press Space to fight back.');
      }
    }
    state.creatures = state.creatures.filter((c) => !c.dead);

    // Floaters and message
    for (const f of state.floaters) { f.t += dt; f.y -= 22 * dt; }
    state.floaters = state.floaters.filter((f) => f.t < 1.4);
    if (state.messageT > 0) state.messageT -= dt;

    if (p.health <= 0) { p.health = 0; state.over = true; events |= EVENT_OVER; }
    return events;
  }

  reset();
  return { state, reset, step, nearestResource, say };
}
