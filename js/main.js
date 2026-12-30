import { TICK_MS, createGame, createWorld, tick } from "./engine.js";
import { isMuted, playSound, toggleMute, unlockAudio } from "./audio.js";
import { drawGame } from "./render.js";
import { loadDifficulty, loadScores, saveDifficulty, saveScore } from "./storage.js";

const MAX_FRAME_MS = 250; // cap catch-up after the tab was in the background
const KEY_ACTIONS = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", " ": "fire" };

const $ = (id) => document.getElementById(id);
const show = (...ids) => ids.forEach((id) => $(id).classList.remove("hidden"));
const hide = (...ids) => ids.forEach((id) => $(id).classList.add("hidden"));

const canvas = $("game");
const ctx = canvas.getContext("2d");
const difficultyButtons = document.querySelectorAll("#difficulty button");

const session = { game: null, running: false, paused: false, difficulty: loadDifficulty() };
const pressed = new Set();
const pointer = { x: null, down: false };
let accumulator = 0;
let lastFrame = 0;

function applyWorld() {
  const world = createWorld(innerWidth, innerHeight);
  canvas.width = world.width;
  canvas.height = world.height;
  document.documentElement.style.setProperty("--ar", world.width / world.height);
  return world;
}

function currentInput() {
  return {
    move: (pressed.has("left") ? -1 : 0) + (pressed.has("right") ? 1 : 0),
    targetX: pointer.x,
    fire: pressed.has("fire") || pointer.down,
  };
}

function renderScores() {
  const list = $("scores");
  list.replaceChildren();
  const scores = loadScores();
  if (!scores.length) {
    list.textContent = "No scores yet";
    return;
  }
  for (const s of scores) {
    const item = document.createElement("li");
    item.textContent = `${s.name} - ${s.score}`;
    list.append(item);
  }
}

function syncSettings() {
  for (const btn of difficultyButtons) btn.classList.toggle("active", btn.dataset.level === session.difficulty);
  $("mute").textContent = isMuted() ? "Sound: off" : "Sound: on";
  $("pause").textContent = session.paused ? "Resume (P)" : "Pause (P)";
}

function endGame() {
  session.running = false;
  hide("pause");
  $("summary").textContent = `Wave reached: ${session.game.wave}   Score: ${session.game.score}`;
  $("name").value = "";
  show("nameForm", "gameover");
}

function startGame() {
  unlockAudio();
  session.game = createGame(applyWorld());
  session.running = true;
  session.paused = false;
  accumulator = 0;
  hide("menu", "gameover");
  show("pause");
  syncSettings();
}

function showMenu() {
  session.running = false;
  session.paused = false;
  applyWorld();
  renderScores();
  hide("gameover", "pause");
  show("menu");
  syncSettings();
}

function togglePause() {
  if (!session.running) return;
  session.paused = !session.paused;
  syncSettings();
}

function frame(now) {
  if (session.running && !session.paused) {
    accumulator = Math.min(accumulator + now - lastFrame, MAX_FRAME_MS);
    while (accumulator >= TICK_MS && session.running) {
      tick(session.game, currentInput(), session.difficulty, playSound);
      accumulator -= TICK_MS;
      if (session.game.over) endGame();
    }
  }
  lastFrame = now;
  if (session.game) drawGame(ctx, session.game, { playing: session.running, paused: session.paused });
  requestAnimationFrame(frame);
}

function pointerX(event) {
  const rect = canvas.getBoundingClientRect();
  return ((event.clientX - rect.left) / rect.width) * canvas.width;
}

function bindControls() {
  for (const btn of difficultyButtons) {
    btn.addEventListener("click", () => {
      session.difficulty = btn.dataset.level;
      saveDifficulty(session.difficulty);
      syncSettings();
    });
  }
  $("mute").addEventListener("click", () => { unlockAudio(); toggleMute(); syncSettings(); });
  $("play").addEventListener("click", startGame);
  $("again").addEventListener("click", startGame);
  $("toMenu").addEventListener("click", showMenu);
  $("pause").addEventListener("click", togglePause);
  $("nameForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const isRecord = saveScore($("name").value, session.game.score);
    if (isRecord) $("summary").textContent += "   NEW HIGH SCORE!";
    hide("nameForm");
  });

  addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT") return;
    if ((e.key === "p" || e.key === "P") && !e.repeat) togglePause();
    if (KEY_ACTIONS[e.key]) { pressed.add(KEY_ACTIONS[e.key]); e.preventDefault(); }
  });
  addEventListener("keyup", (e) => { if (KEY_ACTIONS[e.key]) pressed.delete(KEY_ACTIONS[e.key]); });
  addEventListener("blur", () => pressed.clear());

  const release = () => { pointer.x = null; pointer.down = false; };
  canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); pointer.x = pointerX(e); pointer.down = true; });
  canvas.addEventListener("pointermove", (e) => { if (pointer.down) pointer.x = pointerX(e); });
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
}

applyWorld();
renderScores();
syncSettings();
bindControls();
requestAnimationFrame(frame);

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
