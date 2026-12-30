"use strict";

let W = 960, H = 600, COLS = 10;
const TICK_MS = 20; // original game ran at 50 ticks per second
const SHIP = 50, ALIEN = 50;
const POWER_TICKS = 500;
const DIFFICULTY_KEY = "space-adventure-3398.difficulty";
const DIFFICULTIES = {
  easy: { extra: 0, shotOdds: 300 },
  normal: { extra: 6, shotOdds: 200 },
  hard: { extra: 12, shotOdds: 120 },
};
let difficulty = localStorage.getItem(DIFFICULTY_KEY);
if (!DIFFICULTIES[difficulty]) difficulty = "normal";
const SCORE_KEY = "space-adventure-3398.scores";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const $ = (id) => document.getElementById(id);

const img = (src) => Object.assign(new Image(), { src });
const art = {
  player: img("assets/PlayerShip.png"),
  enemy: img("assets/EnemyShip.png"),
  bg: img("assets/stillBackground.png"),
};

const rectsOverlap = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// ---- high scores ----
function loadScores() {
  try {
    const list = JSON.parse(localStorage.getItem(SCORE_KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveScore(name, score) {
  const list = loadScores();
  list.push({ name: name.trim() || "Unknown", score });
  list.sort((a, b) => b.score - a.score);
  list.length = Math.min(list.length, 10);
  try { localStorage.setItem(SCORE_KEY, JSON.stringify(list)); } catch { /* storage unavailable */ }
  return list[0].score === score;
}

function renderScores() {
  const ol = $("scores");
  ol.replaceChildren();
  const list = loadScores();
  if (!list.length) {
    ol.textContent = "No scores yet";
    return;
  }
  for (const s of list) {
    const li = document.createElement("li");
    li.textContent = `${s.name} - ${s.score}`;
    ol.append(li);
  }
}

// ---- game state ----
let game = null;
let running = false;
let paused = false;
let acc = 0;
let last = 0;
const keys = new Set();
let touchX = null;
let touchFire = false;

// Pick a portrait world on tall screens (phones) and a landscape one otherwise.
function applyLayout() {
  const portrait = innerHeight > innerWidth;
  W = portrait ? 540 : 960;
  H = portrait ? Math.max(800, Math.min(1200, Math.round(540 * innerHeight / innerWidth))) : 600;
  COLS = portrait ? 7 : 10;
  canvas.width = W;
  canvas.height = H;
  document.documentElement.style.setProperty("--ar", W / H);
}

function newGame() {
  applyLayout();
  game = {
    player: { x: W / 2 - SHIP / 2, y: H * 0.8, health: 100, rapid: 0, shield: 0, cooldown: 0, flash: 0 },
    bullets: [], alienBullets: [], aliens: [], powerUps: [],
    particles: [], shake: 0, dir: 1, fast: false, score: 0, wave: 0, waveDelay: -1, tip: 0, tipShown: false, stars: makeStars(),
  };
}

function makeStars() {
  return Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 1 + Math.random() * 2 }));
}

function spawnWave() {
  const g = game;
  g.fast = false;
  g.dir = 1;
  g.alienBullets = [];
  const count = 24 + DIFFICULTIES[difficulty].extra + Math.min(g.wave - 1, 10);
  const left = (W - (COLS * 65 - 15)) / 2;
  let x = left, y = 15;
  for (let i = 0; i < count; i++) {
    if (i % COLS === 0) { x = left; y += 60; }
    g.aliens.push({ x: x + 5, y, shotActive: false, bullet: { x: 0, y: -15, w: 7, h: 10 } });
    x += 65;
  }
}

function shoot() {
  const p = game.player;
  if (p.cooldown > 0) return;
  game.bullets.push({ x: p.x + SHIP / 2, y: p.y - 5, w: 7, h: 10 });
  p.cooldown = p.rapid > 0 ? 3 : 9;
  sfx.play("shot");
}

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 3;
    game.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 20 + Math.random() * 15, color });
  }
}

function tick() {
  const g = game, p = g.player;

  const move = (keys.has("left") ? -1 : 0) + (keys.has("right") ? 1 : 0);
  if (touchX !== null) p.x += Math.max(-15, Math.min(15, touchX - SHIP / 2 - p.x));
  else p.x += move * 15;
  p.x = Math.max(0, Math.min(W - SHIP, p.x));
  if (keys.has("fire") || touchFire) shoot();

  g.tip = Math.max(0, g.tip - 1);
  g.stars.forEach((s) => { s.y += s.s * 0.5; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } });
  g.powerUps.forEach((u) => { u.y += 3; });
  g.powerUps = g.powerUps.filter((u) => u.y <= H);

  if (!g.aliens.length) {
    if (g.waveDelay < 0) { g.wave++; g.waveDelay = 0; sfx.play("wave"); }
    else if (g.waveDelay++ >= 100) { g.waveDelay = -1; spawnWave(); }
  } else {
    updateAliens();
    for (const b of g.bullets) {
      const i = g.aliens.findIndex((a) => rectsOverlap({ x: a.x, y: a.y, w: ALIEN, h: ALIEN }, b));
      if (i < 0) continue;
      const a = g.aliens.splice(i, 1)[0];
      b.y = -15;
      g.score += 10;
      burst(a.x + ALIEN / 2, a.y + ALIEN / 2, "#c6f", 12);
      sfx.play("hit");
      if (Math.random() < 0.2) g.powerUps.push({ type: ["rapid", "shield", "health"][Math.floor(Math.random() * 3)], x: a.x, y: a.y });
    }
  }

  g.bullets.forEach((b) => { b.y -= 12; });
  g.bullets = g.bullets.filter((b) => b.y >= -10);

  const hitbox = { x: p.x, y: p.y, w: SHIP, h: SHIP };
  g.powerUps = g.powerUps.filter((u) => {
    if (!rectsOverlap(hitbox, { x: u.x, y: u.y, w: 28, h: 28 })) return true;
    sfx.play("powerUp");
    if (u.type === "rapid") { p.rapid = POWER_TICKS; if (!g.tipShown) { g.tipShown = true; g.tip = 180; } }
    else if (u.type === "shield") p.shield = POWER_TICKS;
    else p.health = Math.min(100, p.health + 25);
    return false;
  });

  for (const a of g.aliens) {
    const b = a.bullet;
    if (a.shotActive && rectsOverlap(hitbox, b)) {
      b.y = H + 10;
      if (!p.shield) { p.health -= 10; p.flash = 8; g.shake = 8; }
      sfx.play("playerHit");
    }
  }

  p.rapid = Math.max(0, p.rapid - 1);
  p.shield = Math.max(0, p.shield - 1);
  p.cooldown = Math.max(0, p.cooldown - 1);
  p.flash = Math.max(0, p.flash - 1);
  g.shake = Math.max(0, g.shake - 1);
  g.particles.forEach((q) => { q.x += q.vx; q.y += q.vy; q.life--; });
  g.particles = g.particles.filter((q) => q.life > 0);
  if (p.health <= 0) endGame();
}

function updateAliens() {
  const g = game;
  if (!g.fast && g.aliens.length < 5) g.fast = true;
  const step = 3 * g.dir * (g.fast ? 2 : 1);
  if (g.aliens.some((a) => (g.dir > 0 ? a.x + step + ALIEN > W : a.x + step < 0))) g.dir *= -1;
  const dx = 3 * g.dir * (g.fast ? 2 : 1);
  for (const a of g.aliens) {
    a.x += dx;
    if (!a.shotActive && Math.floor(Math.random() * DIFFICULTIES[difficulty].shotOdds) === 0) {
      a.bullet.x = a.x + ALIEN / 2;
      a.bullet.y = a.y + ALIEN * 0.9;
      a.shotActive = true;
    }
    if (a.shotActive) {
      a.bullet.y += 12;
      if (a.bullet.y >= H - 10) a.shotActive = false;
    }
  }
}

function endGame() {
  running = false;
  burst(game.player.x + SHIP / 2, game.player.y + SHIP / 2, "#f44", 30);
  sfx.play("gameOver");
  $("pause").classList.add("hidden");
  $("summary").textContent = `Wave reached: ${game.wave}   Score: ${game.score}`;
  $("name").value = "";
  $("nameForm").classList.remove("hidden");
  $("gameover").classList.remove("hidden");
  draw();
}

// ---- rendering ----
function draw() {
  const g = game, p = g.player;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  if (g.shake) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  if (art.bg.complete) ctx.drawImage(art.bg, 0, 0, W, H);
  ctx.fillStyle = "#fff";
  g.stars.forEach((s) => ctx.fillRect(s.x, s.y, s.s, s.s));

  for (const a of g.aliens) {
    ctx.drawImage(art.enemy, a.x, a.y, ALIEN, ALIEN);
    if (a.shotActive) { ctx.fillStyle = "#ff0"; ctx.fillRect(a.bullet.x, a.bullet.y, 7, 10); }
  }
  for (const u of g.powerUps) {
    ctx.fillStyle = { rapid: "#ff0", shield: "#0ff", health: "#0f0" }[u.type];
    ctx.beginPath(); ctx.arc(u.x + 14, u.y + 14, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#000"; ctx.font = "bold 16px sans-serif"; ctx.textAlign = "center";
    ctx.fillText({ rapid: "R", shield: "S", health: "+" }[u.type], u.x + 14, u.y + 20);
  }
  ctx.fillStyle = "#ff0";
  g.bullets.forEach((b) => ctx.fillRect(b.x, b.y, b.w, b.h));
  for (const q of g.particles) { ctx.globalAlpha = Math.min(1, q.life / 15); ctx.fillStyle = q.color; ctx.fillRect(q.x, q.y, 3, 3); }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (p.health > 0) {
    ctx.drawImage(art.player, p.x, p.y, SHIP, SHIP);
    if (p.flash) { ctx.fillStyle = "rgba(255,40,40,.6)"; ctx.beginPath(); ctx.arc(p.x + 25, p.y + 25, 25, 0, 7); ctx.fill(); }
    if (p.shield) { ctx.strokeStyle = "#0ff"; ctx.beginPath(); ctx.arc(p.x + 25, p.y + 25, 31, 0, 7); ctx.stroke(); }
  }

  ctx.textAlign = "left"; ctx.font = "bold 20px Courier, monospace";
  ctx.fillStyle = "#3396ff"; ctx.fillText(`Score: ${g.score}`, 20, H - 50);
  ctx.fillStyle = "#f00"; ctx.fillText("Health:", 20, H - 20);
  ctx.fillRect(110, H - 36, Math.max(0, p.health) * 2, 18);
  bar(W - 200, 50, "RAPID FIRE", p.rapid, "#ff0");
  bar(W - 200, p.rapid ? 92 : 50, "SHIELD", p.shield, "#0ff");

  ctx.textAlign = "center";
  if (g.waveDelay >= 0 && running) { ctx.fillStyle = "#ff0"; ctx.font = "bold 50px Courier, monospace"; ctx.fillText(`Stage: ${g.wave}`, W / 2, H / 2); }
  if (g.tip && running) { ctx.fillStyle = "rgba(0,0,0,.75)"; ctx.fillRect(W / 2 - 260, 70, 520, 40); ctx.fillStyle = "#fff"; ctx.font = "bold 18px sans-serif"; ctx.fillText("RAPID FIRE ACTIVE - Hold SPACE / touch to fire quickly", W / 2, 96); }
  if (paused) { ctx.fillStyle = "rgba(0,0,0,.7)"; ctx.fillRect(0, 0, W, H); ctx.fillStyle = "#fff"; ctx.font = "bold 50px Courier, monospace"; ctx.fillText("PAUSED", W / 2, H / 2); }
}

function bar(x, y, label, ticks, color) {
  if (!ticks) return;
  ctx.fillStyle = "rgba(0,0,0,.7)"; ctx.fillRect(x - 8, y - 4, 196, 38);
  ctx.fillStyle = "#fff"; ctx.font = "bold 13px sans-serif"; ctx.textAlign = "left";
  ctx.fillText(`${label}  ${Math.ceil(ticks / 50)}s`, x, y + 10);
  ctx.fillStyle = "#444"; ctx.fillRect(x, y + 16, 180, 10);
  ctx.fillStyle = color; ctx.fillRect(x, y + 16, 180 * ticks / POWER_TICKS, 10);
}

// ---- loop & flow ----
function frame(now) {
  if (running && !paused) {
    acc = Math.min(acc + now - last, 250);
    while (acc >= TICK_MS && running) { tick(); acc -= TICK_MS; }
  }
  last = now;
  if (game) draw();
  requestAnimationFrame(frame);
}

function start() {
  sfx.unlock();
  newGame();
  running = true;
  paused = false;
  acc = 0;
  $("menu").classList.add("hidden");
  $("gameover").classList.add("hidden");
  $("pause").classList.remove("hidden");
}

function showMenu() {
  running = false;
  applyLayout();
  paused = false;
  renderScores();
  $("gameover").classList.add("hidden");
  $("pause").classList.add("hidden");
  $("menu").classList.remove("hidden");
}

function togglePause() {
  if (!running) return;
  paused = !paused;
  $("pause").textContent = paused ? "Resume (P)" : "Pause (P)";
}

for (const btn of document.querySelectorAll("#difficulty button")) {
  btn.onclick = () => { difficulty = btn.dataset.level; localStorage.setItem(DIFFICULTY_KEY, difficulty); syncSettings(); };
}
function syncSettings() {
  for (const btn of document.querySelectorAll("#difficulty button")) btn.classList.toggle("active", btn.dataset.level === difficulty);
  $("mute").textContent = sfx.muted ? "Sound: off" : "Sound: on";
}
$("mute").onclick = () => { sfx.unlock(); sfx.toggleMute(); syncSettings(); };
$("play").onclick = start;
$("again").onclick = start;
$("toMenu").onclick = showMenu;
$("pause").onclick = togglePause;
$("nameForm").onsubmit = (e) => {
  e.preventDefault();
  const record = saveScore($("name").value, game.score);
  $("summary").textContent += record ? "   NEW HIGH SCORE!" : "";
  $("nameForm").classList.add("hidden");
};

const keyMap = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", " ": "fire" };
addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;
  if ((e.key === "p" || e.key === "P") && !e.repeat) togglePause();
  if (keyMap[e.key]) { keys.add(keyMap[e.key]); e.preventDefault(); }
});
addEventListener("keyup", (e) => { if (keyMap[e.key]) keys.delete(keyMap[e.key]); });
addEventListener("blur", () => keys.clear());

function pointerX(e) {
  const r = canvas.getBoundingClientRect();
  return ((e.clientX - r.left) / r.width) * W;
}
canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); touchX = pointerX(e); touchFire = true; });
canvas.addEventListener("pointermove", (e) => { if (touchFire) touchX = pointerX(e); });
const release = () => { touchX = null; touchFire = false; };
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);

applyLayout();
renderScores();
syncSettings();
requestAnimationFrame(frame);

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
