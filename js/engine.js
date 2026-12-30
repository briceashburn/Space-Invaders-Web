// Pure game logic: no DOM, audio or storage access, so it can run under Node tests.

export const TICK_MS = 20; // the original Java game ran at 50 ticks per second
export const TICKS_PER_SECOND = 1000 / TICK_MS;
export const SHIP = 50;
export const ALIEN = 50;
export const POWERUP_SIZE = 28;
export const POWER_TICKS = 500;
export const MAX_HEALTH = 100;
export const BULLET = { w: 7, h: 10 };

const PLAYER_SPEED = 15;
const PLAYER_BULLET_SPEED = 12;
const ALIEN_BULLET_SPEED = 12;
const ALIEN_SPEED = 3;
const ALIEN_SPACING = 65;
const ALIEN_ROW_HEIGHT = 60;
const BASE_ALIENS = 24;
const FAST_THRESHOLD = 5;
const WAVE_DELAY_TICKS = 100;
const BULLET_DAMAGE = 10;
const HEALTH_PICKUP = 25;
const POWERUP_DROP_CHANCE = 0.2;
const POWERUP_FALL_SPEED = 3;
const TIP_TICKS = 180;
const POWERUP_TYPES = ["rapid", "shield", "health"];

export const DIFFICULTIES = {
  easy: { extra: 0, shotOdds: 300 },
  normal: { extra: 6, shotOdds: 200 },
  hard: { extra: 12, shotOdds: 120 },
};
export const DEFAULT_DIFFICULTY = "normal";

export const rectsOverlap = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Portrait world on tall screens (phones), landscape otherwise.
export function createWorld(viewWidth, viewHeight) {
  if (viewHeight > viewWidth) {
    const height = clamp(Math.round((540 * viewHeight) / viewWidth), 800, 1200);
    return { width: 540, height, cols: 7 };
  }
  return { width: 960, height: 600, cols: 10 };
}

export function createGame(world, rng = Math.random) {
  return {
    world,
    rng,
    player: { x: world.width / 2 - SHIP / 2, y: world.height * 0.8, health: MAX_HEALTH, rapid: 0, shield: 0, cooldown: 0, flash: 0 },
    bullets: [],
    aliens: [],
    powerUps: [],
    particles: [],
    stars: Array.from({ length: 70 }, () => ({ x: rng() * world.width, y: rng() * world.height, size: 1 + rng() * 2 })),
    shake: 0,
    dir: 1,
    fast: false,
    score: 0,
    wave: 0,
    waveDelay: -1, // -1 while a wave is in progress, otherwise ticks since the last wave was cleared
    tip: 0,
    tipShown: false,
    over: false,
  };
}

export function spawnWave(game, difficulty) {
  const { world } = game;
  game.fast = false;
  game.dir = 1;
  const count = BASE_ALIENS + DIFFICULTIES[difficulty].extra + Math.min(game.wave - 1, 10);
  const left = (world.width - (world.cols * ALIEN_SPACING - 15)) / 2;
  let x = left;
  let y = 15;
  for (let i = 0; i < count; i++) {
    if (i % world.cols === 0) { x = left; y += ALIEN_ROW_HEIGHT; }
    game.aliens.push({ x: x + 5, y, shotActive: false, bullet: { x: 0, y: -15, ...BULLET } });
    x += ALIEN_SPACING;
  }
}

function burst(game, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = game.rng() * Math.PI * 2;
    const speed = 1 + game.rng() * 3;
    game.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 20 + game.rng() * 15, color });
  }
}

function shoot(game, emit) {
  const p = game.player;
  if (p.cooldown > 0) return;
  game.bullets.push({ x: p.x + SHIP / 2, y: p.y - 5, ...BULLET });
  p.cooldown = p.rapid > 0 ? 3 : 9;
  emit("shot");
}

function updateAliens(game, difficulty) {
  const { world } = game;
  if (!game.fast && game.aliens.length < FAST_THRESHOLD) game.fast = true;
  const speed = ALIEN_SPEED * (game.fast ? 2 : 1);
  const wouldLeave = (a) => (game.dir > 0 ? a.x + speed + ALIEN > world.width : a.x - speed < 0);
  if (game.aliens.some(wouldLeave)) game.dir *= -1;
  for (const a of game.aliens) {
    a.x += speed * game.dir;
    if (!a.shotActive && Math.floor(game.rng() * DIFFICULTIES[difficulty].shotOdds) === 0) {
      a.bullet.x = a.x + ALIEN / 2;
      a.bullet.y = a.y + ALIEN * 0.9;
      a.shotActive = true;
    }
    if (a.shotActive) {
      a.bullet.y += ALIEN_BULLET_SPEED;
      if (a.bullet.y >= world.height - 10) a.shotActive = false;
    }
  }
}

function resolvePlayerShots(game, emit) {
  for (const b of game.bullets) {
    const i = game.aliens.findIndex((a) => rectsOverlap({ x: a.x, y: a.y, w: ALIEN, h: ALIEN }, b));
    if (i < 0) continue;
    const [alien] = game.aliens.splice(i, 1);
    b.y = -15;
    game.score += 10;
    burst(game, alien.x + ALIEN / 2, alien.y + ALIEN / 2, "#c6f", 12);
    emit("hit");
    if (game.rng() < POWERUP_DROP_CHANCE) {
      const type = POWERUP_TYPES[Math.floor(game.rng() * POWERUP_TYPES.length)];
      game.powerUps.push({ type, x: alien.x, y: alien.y });
    }
  }
}

function collectPowerUps(game, hitbox, emit) {
  const p = game.player;
  game.powerUps = game.powerUps.filter((u) => {
    if (!rectsOverlap(hitbox, { x: u.x, y: u.y, w: POWERUP_SIZE, h: POWERUP_SIZE })) return true;
    emit("powerUp");
    if (u.type === "rapid") {
      p.rapid = POWER_TICKS;
      if (!game.tipShown) { game.tipShown = true; game.tip = TIP_TICKS; }
    } else if (u.type === "shield") {
      p.shield = POWER_TICKS;
    } else {
      p.health = Math.min(MAX_HEALTH, p.health + HEALTH_PICKUP);
    }
    return false;
  });
}

function resolveAlienShots(game, hitbox, emit) {
  const p = game.player;
  for (const a of game.aliens) {
    if (!a.shotActive || !rectsOverlap(hitbox, a.bullet)) continue;
    a.bullet.y = game.world.height + 10;
    if (!p.shield) { p.health -= BULLET_DAMAGE; p.flash = 8; game.shake = 8; }
    emit("playerHit");
  }
}

/**
 * Advances the game by one 20 ms tick.
 * input: { move: -1 | 0 | 1, targetX: number | null, fire: boolean }
 * emit: called with an event name ("shot", "hit", "powerUp", "playerHit", "wave", "gameOver").
 */
export function tick(game, input, difficulty, emit = () => {}) {
  if (game.over) return;
  const { world, player: p } = game;

  if (input.targetX !== null) p.x += clamp(input.targetX - SHIP / 2 - p.x, -PLAYER_SPEED, PLAYER_SPEED);
  else p.x += input.move * PLAYER_SPEED;
  p.x = clamp(p.x, 0, world.width - SHIP);
  if (input.fire) shoot(game, emit);

  game.tip = Math.max(0, game.tip - 1);
  for (const s of game.stars) {
    s.y += s.size * 0.5;
    if (s.y > world.height) { s.y = 0; s.x = game.rng() * world.width; }
  }
  for (const u of game.powerUps) u.y += POWERUP_FALL_SPEED;
  game.powerUps = game.powerUps.filter((u) => u.y <= world.height);

  if (game.aliens.length === 0) {
    if (game.waveDelay < 0) { game.wave++; game.waveDelay = 0; emit("wave"); }
    else if (game.waveDelay++ >= WAVE_DELAY_TICKS) { game.waveDelay = -1; spawnWave(game, difficulty); }
  } else {
    updateAliens(game, difficulty);
    resolvePlayerShots(game, emit);
  }

  for (const b of game.bullets) b.y -= PLAYER_BULLET_SPEED;
  game.bullets = game.bullets.filter((b) => b.y >= -10);

  const hitbox = { x: p.x, y: p.y, w: SHIP, h: SHIP };
  collectPowerUps(game, hitbox, emit);
  resolveAlienShots(game, hitbox, emit);

  for (const key of ["rapid", "shield", "cooldown", "flash"]) p[key] = Math.max(0, p[key] - 1);
  game.shake = Math.max(0, game.shake - 1);
  for (const q of game.particles) { q.x += q.vx; q.y += q.vy; q.life--; }
  game.particles = game.particles.filter((q) => q.life > 0);

  if (p.health <= 0) {
    game.over = true;
    burst(game, p.x + SHIP / 2, p.y + SHIP / 2, "#f44", 30);
    emit("gameOver");
  }
}
