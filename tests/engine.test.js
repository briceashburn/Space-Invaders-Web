import assert from "node:assert/strict";
import { test } from "node:test";
import { DIFFICULTIES, SHIP, createGame, createWorld, rectsOverlap, spawnWave, tick } from "../js/engine.js";

const IDLE = { move: 0, targetX: null, fire: false };
const world = createWorld(1280, 720);
const noRandom = () => 0.99; // never fires, never drops power-ups

test("createWorld picks portrait on tall screens and clamps the height", () => {
  assert.deepEqual(createWorld(1280, 720), { width: 960, height: 600, cols: 10 });
  assert.deepEqual(createWorld(390, 844), { width: 540, height: 1169, cols: 7 });
  assert.equal(createWorld(400, 4000).height, 1200);
  assert.equal(createWorld(500, 510).height, 800);
});

test("rectsOverlap treats touching edges as not overlapping", () => {
  const a = { x: 0, y: 0, w: 10, h: 10 };
  assert.equal(rectsOverlap(a, { x: 5, y: 5, w: 10, h: 10 }), true);
  assert.equal(rectsOverlap(a, { x: 10, y: 0, w: 10, h: 10 }), false);
});

test("spawnWave scales with difficulty and fits the world columns", () => {
  const game = createGame(world, noRandom);
  game.wave = 1;
  spawnWave(game, "hard");
  assert.equal(game.aliens.length, 24 + DIFFICULTIES.hard.extra);
  assert.ok(game.aliens.every((a) => a.x >= 0 && a.x + 50 <= world.width));
});

test("a wave spawns after the delay and the stage counter advances once", () => {
  const game = createGame(world, noRandom);
  const events = [];
  for (let i = 0; i < 110; i++) tick(game, IDLE, "normal", (e) => events.push(e));
  assert.equal(game.wave, 1);
  assert.equal(events.filter((e) => e === "wave").length, 1);
  assert.equal(game.aliens.length, 30);
});

test("firing kills an alien, scores 10 and respects the cooldown", () => {
  const game = createGame(world, noRandom);
  game.wave = 1;
  game.waveDelay = -1;
  const alien = (x, y) => ({ x, y, shotActive: false, bullet: { x: 0, y: -15, w: 7, h: 10 } });
  // Extra aliens keep the group below the "fast" threshold so the target moves predictably.
  for (let i = 0; i < 5; i++) game.aliens.push(alien(0, 0));
  game.aliens.push(alien(game.player.x - 12, game.player.y - 100));
  const events = [];
  for (let i = 0; i < 15; i++) tick(game, { ...IDLE, fire: true }, "normal", (e) => events.push(e));
  assert.equal(game.score, 10);
  assert.ok(events.includes("hit"));
  assert.ok(events.filter((e) => e === "shot").length <= 2);
});

test("alien bullets hurt the player unless shielded, and health ends the game", () => {
  const game = createGame(world, noRandom);
  game.waveDelay = -1;
  const alien = { x: 0, y: 0, shotActive: true, bullet: { x: game.player.x + 10, y: game.player.y, w: 7, h: 10 } };
  game.aliens.push(alien);
  game.player.shield = 100;
  tick(game, IDLE, "normal");
  assert.equal(game.player.health, 100);

  game.player.shield = 0;
  alien.bullet.y = game.player.y;
  alien.shotActive = true;
  tick(game, IDLE, "normal");
  assert.equal(game.player.health, 90);

  game.player.health = 10;
  alien.bullet.y = game.player.y;
  alien.shotActive = true;
  const events = [];
  tick(game, IDLE, "normal", (e) => events.push(e));
  assert.equal(game.over, true);
  assert.ok(events.includes("gameOver"));
});

test("the player is clamped to the playfield", () => {
  const game = createGame(world, noRandom);
  for (let i = 0; i < 200; i++) tick(game, { ...IDLE, move: 1 }, "normal");
  assert.equal(game.player.x, world.width - SHIP);
  for (let i = 0; i < 200; i++) tick(game, { ...IDLE, targetX: -500 }, "normal");
  assert.equal(game.player.x, 0);
});
