// Ember Hollow tuning: every number the simulation and the renderer share.
export const STEP = 1 / 60;
export const VIEW = { width: 960, height: 540 };
export const WORLD = { width: 2400, height: 1600 };
export const BEST_KEY = 'ember-hollow-best-days';

/** One full day-and-night cycle, in seconds of play. Time 0 is dawn. */
export const CYCLE = 150;
export const DAY_END = 82; // after this, dusk falls into night
export const NIGHT_END = 138; // after this, the sky lightens toward dawn

export const PLAYER = {
  radius: 14,
  speed: 185,
  maxHealth: 100,
  maxHunger: 100,
  hungerPerSecond: 0.55,
  starveDamagePerSecond: 2.2,
  regenPerSecond: 1.1,
  gatherRange: 58,
  attackRange: 62,
  attackCooldown: 0.38,
  attackDamage: 34,
};

export const RECIPES = {
  campfire: { label: 'Campfire', cost: { wood: 3, stone: 2 } },
  wall: { label: 'Wood wall', cost: { wood: 2 } },
  torch: { label: 'Torch post', cost: { wood: 1, fiber: 1 } },
};

export const CREATURE = {
  radius: 13,
  speed: 96,
  maxHealth: 68,
  damage: 9,
  attackCooldown: 0.9,
  spawnIntervalNight: 7,
  maxAtOnce: 7,
};
