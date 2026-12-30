import { ALIEN, BULLET, POWERUP_SIZE, POWER_TICKS, SHIP, TICKS_PER_SECOND } from "./engine.js";

const loadImage = (src) => Object.assign(new Image(), { src });
const art = {
  player: loadImage("assets/PlayerShip.png"),
  enemy: loadImage("assets/EnemyShip.png"),
  background: loadImage("assets/stillBackground.png"),
};

const POWERUP_STYLE = {
  rapid: { color: "#ff0", glyph: "R" },
  shield: { color: "#0ff", glyph: "S" },
  health: { color: "#0f0", glyph: "+" },
};
const MONO = "Courier, monospace";
const FULL_CIRCLE = Math.PI * 2;

function circle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, FULL_CIRCLE);
}

function drawTimerBar(ctx, x, y, label, ticks, color) {
  if (!ticks) return;
  ctx.fillStyle = "rgba(0,0,0,.7)";
  ctx.fillRect(x - 8, y - 4, 196, 38);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`${label}  ${Math.ceil(ticks / TICKS_PER_SECOND)}s`, x, y + 10);
  ctx.fillStyle = "#444";
  ctx.fillRect(x, y + 16, 180, 10);
  ctx.fillStyle = color;
  ctx.fillRect(x, y + 16, (180 * ticks) / POWER_TICKS, 10);
}

function drawField(ctx, game) {
  const { width, height } = game.world;
  if (game.shake) ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  if (art.background.complete) ctx.drawImage(art.background, 0, 0, width, height);
  ctx.fillStyle = "#fff";
  for (const s of game.stars) ctx.fillRect(s.x, s.y, s.size, s.size);

  for (const a of game.aliens) {
    ctx.drawImage(art.enemy, a.x, a.y, ALIEN, ALIEN);
    if (a.shotActive) { ctx.fillStyle = "#ff0"; ctx.fillRect(a.bullet.x, a.bullet.y, BULLET.w, BULLET.h); }
  }
  for (const u of game.powerUps) {
    const { color, glyph } = POWERUP_STYLE[u.type];
    const r = POWERUP_SIZE / 2;
    ctx.fillStyle = color;
    circle(ctx, u.x + r, u.y + r, r);
    ctx.fill();
    ctx.fillStyle = "#000";
    ctx.font = "bold 16px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(glyph, u.x + r, u.y + r + 6);
  }
  ctx.fillStyle = "#ff0";
  for (const b of game.bullets) ctx.fillRect(b.x, b.y, b.w, b.h);
  for (const q of game.particles) {
    ctx.globalAlpha = Math.min(1, q.life / 15);
    ctx.fillStyle = q.color;
    ctx.fillRect(q.x, q.y, 3, 3);
  }
  ctx.globalAlpha = 1;
}

function drawPlayer(ctx, p) {
  if (p.health <= 0) return;
  const cx = p.x + SHIP / 2, cy = p.y + SHIP / 2;
  ctx.drawImage(art.player, p.x, p.y, SHIP, SHIP);
  if (p.flash) { ctx.fillStyle = "rgba(255,40,40,.6)"; circle(ctx, cx, cy, SHIP / 2); ctx.fill(); }
  if (p.shield) { ctx.strokeStyle = "#0ff"; circle(ctx, cx, cy, SHIP / 2 + 6); ctx.stroke(); }
}

function drawHud(ctx, game) {
  const { width, height } = game.world;
  const p = game.player;
  ctx.textAlign = "left";
  ctx.font = `bold 20px ${MONO}`;
  ctx.fillStyle = "#3396ff";
  ctx.fillText(`Score: ${game.score}`, 20, height - 50);
  ctx.fillStyle = "#f00";
  ctx.fillText("Health:", 20, height - 20);
  ctx.fillRect(110, height - 36, Math.max(0, p.health) * 2, 18);
  drawTimerBar(ctx, width - 200, 50, "RAPID FIRE", p.rapid, "#ff0");
  drawTimerBar(ctx, width - 200, p.rapid ? 92 : 50, "SHIELD", p.shield, "#0ff");
}

function drawMessages(ctx, game, { playing, paused }) {
  const { width, height } = game.world;
  ctx.textAlign = "center";
  if (game.waveDelay >= 0 && playing) {
    ctx.fillStyle = "#ff0";
    ctx.font = `bold 50px ${MONO}`;
    ctx.fillText(`Stage: ${game.wave}`, width / 2, height / 2);
  }
  if (game.tip && playing) {
    ctx.fillStyle = "rgba(0,0,0,.75)";
    ctx.fillRect(width / 2 - 260, 70, 520, 40);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText("RAPID FIRE ACTIVE - Hold SPACE / touch to fire quickly", width / 2, 96);
  }
  if (paused) {
    ctx.fillStyle = "rgba(0,0,0,.7)";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#fff";
    ctx.font = `bold 50px ${MONO}`;
    ctx.fillText("PAUSED", width / 2, height / 2);
  }
}

export function drawGame(ctx, game, status) {
  const { width, height } = game.world;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  drawField(ctx, game);
  ctx.restore();
  drawPlayer(ctx, game.player);
  drawHud(ctx, game);
  drawMessages(ctx, game, status);
}
