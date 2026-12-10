
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const $ = id => document.getElementById(id);

const playerSelect = $("playerSelect");
const enemySelect = $("enemySelect");
const difficultySelect = $("difficulty");

const overlay = $("overlay");
const startBtn = $("startBtn");

const W = canvas.width;
const H = canvas.height;
const FLOOR = 420;

const fighters = {
  tiger: {
    name: "RED TIGER",
    color: "#ed3948",
    shorts: "#981b2a",
    skin: "#d79a73",
    hair: "#211b1a"
  },
  wolf: {
    name: "BLUE WOLF",
    color: "#278eea",
    shorts: "#164b91",
    skin: "#c88e6c",
    hair: "#252a34"
  },
  shadow: {
    name: "SHADOW",
    color: "#a36aff",
    shorts: "#4b277d",
    skin: "#b77f68",
    hair: "#17131e"
  },
  dragon: {
    name: "DRAGON",
    color: "#f0a32d",
    shorts: "#9c4c15",
    skin: "#d8a17b",
    hair: "#2c1a12"
  },
  champion: {
    name: "CHAMPION",
    color: "#e7c74c",
    shorts: "#8b7024",
    skin: "#b97c5b",
    hair: "#30241d"
  },
  phantom: {
    name: "PHANTOM",
    color: "#4bd4c3",
    shorts: "#176e68",
    skin: "#b98a70",
    hair: "#192b2a"
  }
};

const difficultySettings = {
  easy: {
    label: "EASY",
    speed: 1.6,
    attackChance: 0.012,
    heavyChance: 0.12,
    specialChance: 0.025,
    blockChance: 0.08,
    damage: 0.75,
    cooldown: 75
  },
  medium: {
    label: "MEDIUM",
    speed: 2.3,
    attackChance: 0.025,
    heavyChance: 0.25,
    specialChance: 0.07,
    blockChance: 0.22,
    damage: 1,
    cooldown: 48
  },
  hard: {
    label: "HARD",
    speed: 3,
    attackChance: 0.045,
    heavyChance: 0.38,
    specialChance: 0.13,
    blockChance: 0.42,
    damage: 1.3,
    cooldown: 30
  },
  hardcore: {
    label: "HARDCORE",
    speed: 3.8,
    attackChance: 0.075,
    heavyChance: 0.52,
    specialChance: 0.23,
    blockChance: 0.62,
    damage: 1.8,
    cooldown: 17
  }
};

let player;
let enemy;

let running = false;
let paused = false;
let gameOver = false;

let timeLeft = 99;
let timerFrames = 0;
let enemyCooldown = 0;
let lastFrame = 0;
let animationId = null;

const keys = {};
const particles = [];
const texts = [];

function makeFighter(x, data, facing, cpu) {
  return {
    x,
    y: FLOOR,
    vx: 0,
    vy: 0,
    health: 100,
    data,
    facing,
    cpu,
    attackTimer: 0,
    attackType: "",
    attackHit: false,
    block: false,
    stun: 0,
    flash: 0,
    walk: 0
  };
}

function setupFighters() {
  player = makeFighter(330, fighters[playerSelect.value], 1, false);
  enemy = makeFighter(670, fighters[enemySelect.value], -1, true);

  $("playerName").textContent = player.data.name;
  $("enemyName").textContent = enemy.data.name;

  updateHealth();
  draw();
}

function getDifficulty() {
  return difficultySettings[difficultySelect.value];
}

function updateDifficulty() {
  $("difficultyText").textContent = getDifficulty().label;
}

function updateHealth() {
  $("playerBar").style.width = Math.max(0, player.health) + "%";
  $("enemyBar").style.width = Math.max(0, enemy.health) + "%";

  $("playerHP").textContent = Math.ceil(player.health) + " HP";
  $("enemyHP").textContent = Math.ceil(enemy.health) + " HP";
}

function showOverlay(tag, title, message, button) {
  $("overlayTag").textContent = tag;
  $("overlayTitle").textContent = title;
  $("overlayMessage").textContent = message;
  startBtn.textContent = button;
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  overlay.classList.add("hidden");
}

function startGame() {
  if (animationId) cancelAnimationFrame(animationId);

  setupFighters();

  timeLeft = 99;
  timerFrames = 0;
  enemyCooldown = 0;

  particles.length = 0;
  texts.length = 0;

  $("timer").textContent = timeLeft;

  running = true;
  paused = false;
  gameOver = false;

  $("pauseBtn").textContent = "Ⅱ PAUSE";

  Object.keys(keys).forEach(k => keys[k] = false);

  hideOverlay();
  lastFrame = 0;
  gameLoop(0);
}

function endGame(winner) {
  if (gameOver) return;

  gameOver = true;
  running = false;
  paused = false;

  if (winner === "player") {
    showOverlay("VICTORY", "YOU WIN!", "Ajoyib! Siz raqibingizni yutdingiz.", "FIGHT AGAIN");
  } else if (winner === "enemy") {
    showOverlay("DEFEAT", "YOU LOSE!", "Raqibingiz g‘alaba qozondi. Yana urinib ko‘ring!", "TRY AGAIN");
  } else {
    showOverlay("TIME UP", "DRAW!", "Jang durang bilan yakunlandi.", "REMATCH");
  }
}

function togglePause() {
  if (!running || gameOver) return;

  paused = !paused;

  if (paused) {
    $("pauseBtn").textContent = "▶ RESUME";
    showOverlay("GAME PAUSED", "PAUSE", "Davom etish uchun tugmani bosing.", "RESUME");
  } else {
    $("pauseBtn").textContent = "Ⅱ PAUSE";
    hideOverlay();
    lastFrame = 0;
    gameLoop(0);
  }
}

function doAttack(fighter, type) {
  if (!running || paused || gameOver) return;
  if (fighter.attackTimer > 0 || fighter.stun > 0) return;

  fighter.block = false;
  fighter.attackType = type;
  fighter.attackHit = false;

  fighter.attackTimer =
    type === "light" ? 22 :
    type === "heavy" ? 34 : 46;
}

function jump() {
  if (!running || paused || gameOver) return;

  if (player.y >= FLOOR - 1) {
    player.vy = -13;
  }
}

function getDamage(type) {
  if (type === "light") return 6;
  if (type === "heavy") return 11;
  return 17;
}

function addText(x, y, text, color) {
  texts.push({ x, y, text, color, life: 40 });
}

function hitParticles(x, y, color) {
  for (let i = 0; i < 10; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - .5) * 8,
      vy: (Math.random() - .5) * 8,
      life: 25,
      color
    });
  }
}

function hit(attacker, defender) {
  if (attacker.attackHit) return;

  if (Math.abs(attacker.x - defender.x) > 112) return;

  attacker.attackHit = true;

  let damage = getDamage(attacker.attackType);

  if (attacker.cpu) {
    damage *= getDifficulty().damage;
  }

  if (defender.block) {
    damage *= .3;
    addText(defender.x, defender.y - 110, "BLOCK!", "#71c8ff");
  } else {
    defender.stun = attacker.attackType === "special" ? 20 : 11;
    defender.flash = 8;
    defender.vx += attacker.facing * 9;

    addText(
      defender.x,
      defender.y - 105,
      "-" + Math.round(damage),
      "#ffe16b"
    );

    hitParticles(defender.x, defender.y - 75, attacker.data.color);
  }

  defender.health = Math.max(0, defender.health - damage);
  updateHealth();

  if (defender.health <= 0) {
    endGame(attacker.cpu ? "enemy" : "player");
  }
}

function updateFacing() {
  player.facing = player.x < enemy.x ? 1 : -1;
  enemy.facing = -player.facing;
}

function updatePlayer() {
  if (player.stun > 0) return;

  if (keys.a || keys.arrowleft) player.vx = -3.5;
  if (keys.d || keys.arrowright) player.vx = 3.5;

  if (keys.j) doAttack(player, "light");
  if (keys.k) doAttack(player, "heavy");
  if (keys.l) doAttack(player, "special");
}

function updateEnemy() {
  if (enemy.stun > 0) return;

  const config = getDifficulty();
  const distance = Math.abs(player.x - enemy.x);
  const direction = player.x > enemy.x ? 1 : -1;

  enemyCooldown--;

  if (distance > 100) {
    enemy.vx = direction * config.speed;
    enemy.block = false;
  } else {
    enemy.vx *= .5;
  }

  if (difficultySelect.value === "hard" ||
      difficultySelect.value === "hardcore") {
    enemy.block = distance < 120 &&
      player.attackTimer > 8 &&
      Math.random() < config.blockChance;
  }

  if (enemyCooldown <= 0 && distance < 120) {
    const roll = Math.random();

    if (roll < config.specialChance) {
      doAttack(enemy, "special");
    } else if (roll < config.specialChance + config.heavyChance) {
      doAttack(enemy, "heavy");
    } else if (roll < config.specialChance + config.heavyChance + config.attackChance * 3) {
      doAttack(enemy, "light");
    }

    enemyCooldown = config.cooldown + Math.random() * config.cooldown;
  }

  if (difficultySelect.value === "hardcore" &&
      distance < 110 &&
      enemy.attackTimer === 0 &&
      Math.random() < .025) {
    doAttack(enemy, Math.random() < .5 ? "heavy" : "special");
  }
}

function updateFighter(f) {
  if (f.stun > 0) f.stun--;
  if (f.flash > 0) f.flash--;
  if (f.attackTimer > 0) f.attackTimer--;

  f.x += f.vx;
  f.y += f.vy;

  f.vx *= .82;
  f.vy += .65;

  if (f.y > FLOOR) {
    f.y = FLOOR;
    f.vy = 0;
  }

  f.x = Math.max(60, Math.min(W - 60, f.x));

  if (f.attackTimer === 0) {
    f.attackType = "";
    f.attackHit = false;
  }

  if (Math.abs(f.vx) > .5) f.walk += .18;
}

function checkHits() {
  if (player.attackTimer > 8 && player.attackTimer < 18) {
    hit(player, enemy);
  }

  if (player.attackType === "special" &&
      player.attackTimer > 12 && player.attackTimer < 27) {
    hit(player, enemy);
  }

  if (enemy.attackTimer > 8 && enemy.attackTimer < 20) {
    hit(enemy, player);
  }

  if (enemy.attackType === "special" &&
      enemy.attackTimer > 12 && enemy.attackTimer < 29) {
    hit(enemy, player);
  }
}

function updateEffects() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += .15;
    p.life--;

    if (p.life <= 0) particles.splice(i, 1);
  }

  for (let i = texts.length - 1; i >= 0; i--) {
    const t = texts[i];
    t.y--;
    t.life--;

    if (t.life <= 0) texts.splice(i, 1);
  }
}

function updateTimer() {
  timerFrames++;

  if (timerFrames >= 60) {
    timerFrames = 0;
    timeLeft--;
    $("timer").textContent = timeLeft;

    if (timeLeft <= 0) {
      if (player.health > enemy.health) endGame("player");
      else if (enemy.health > player.health) endGame("enemy");
      else endGame("draw");
    }
  }
}

/* ARENA */

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, "#18243b");
  gradient.addColorStop(.55, "#202b3b");
  gradient.addColorStop(1, "#0b111b");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 100; i++) {
    const x = (i * 83) % W;
    const y = 110 + (i * 37) % 125;

    ctx.fillStyle = i % 2 ? "#35435a" : "#53617a";
    ctx.beginPath();
    ctx.arc(x, y, 3 + i % 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#303b4d";
  ctx.fillRect(0, 300, W, 220);

  ctx.fillStyle = "#3d495a";
  ctx.beginPath();
  ctx.ellipse(500, 400, 420, 90, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#303b4b";
  ctx.beginPath();
  ctx.ellipse(500, 400, 390, 72, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,.18)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(500, 400, 310, 55, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,.08)";
  ctx.font = "bold 62px Arial";
  ctx.textAlign = "center";
  ctx.fillText("FIGHT", 500, 420);

  ctx.strokeStyle = "#e84650";
  ctx.lineWidth = 6;

  [325, 355, 385].forEach(y => {
    ctx.beginPath();
    ctx.moveTo(25, y);
    ctx.lineTo(975, y);
    ctx.stroke();
  });

  ctx.fillStyle = "#c6ccd7";
  ctx.fillRect(20, 300, 9, 130);
  ctx.fillRect(971, 300, 9, 130);
}

function drawFighter(f) {
  const d = f.data;

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);

  ctx.fillStyle = "#0006";
  ctx.beginPath();
  ctx.ellipse(0, 0, 42, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const movement = Math.sin(f.walk) * 5;
  const attacking = f.attackTimer > 0;

  // Legs
  ctx.strokeStyle = d.skin;
  ctx.lineWidth = 15;
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.moveTo(-12, -42);
  ctx.lineTo(-17 + movement, -10);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(12, -42);
  ctx.lineTo(18 - movement, -10);
  ctx.stroke();

  // Shorts
  ctx.fillStyle = d.shorts;
  ctx.fillRect(-25, -53, 50, 18);

  // Body
  ctx.fillStyle = f.flash > 0 ? "#fff" : d.color;
  ctx.beginPath();
  ctx.roundRect(-24, -105, 48, 62, 10);
  ctx.fill();

  // Neck
  ctx.fillStyle = d.skin;
  ctx.fillRect(-8, -115, 16, 14);

  // Head
  ctx.fillStyle = f.flash > 0 ? "#fff" : d.skin;
  ctx.beginPath();
  ctx.arc(0, -128, 17, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = d.hair;
  ctx.beginPath();
  ctx.arc(0, -135, 16, Math.PI, Math.PI * 2);
  ctx.fill();

  // Eye
  ctx.fillStyle = "#111";
  ctx.beginPath();
  ctx.arc(7, -129, 2, 0, Math.PI * 2);
  ctx.fill();

  // Arms
  let frontX = 30;
  let frontY = -92;

  if (f.block) {
    frontX = 20;
    frontY = -115;
  }

  if (attacking && f.attackType === "light") {
    frontX = 62;
    frontY = -95;
  }

  if (attacking && f.attackType === "heavy") {
    frontX = 68;
    frontY = -76;
  }

  if (attacking && f.attackType === "special") {
    frontX = 78;
    frontY = -104;
  }

  ctx.strokeStyle = d.skin;
  ctx.lineWidth = 13;

  ctx.beginPath();
  ctx.moveTo(18, -95);
  ctx.lineTo(frontX, frontY);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-18, -95);
  ctx.lineTo(-30, f.block ? -112 : -80);
  ctx.stroke();

  ctx.fillStyle = d.color;
  ctx.beginPath();
  ctx.arc(frontX, frontY, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(-30, f.block ? -112 : -80, 10, 0, Math.PI * 2);
  ctx.fill();

  if (attacking && f.attackType === "special") {
    ctx.globalAlpha = .7;
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(50, -100, 35, -1, 1);
    ctx.stroke();
  }

  ctx.restore();

  ctx.fillStyle = "#fff";
  ctx.font = "bold 12px Arial";
  ctx.textAlign = "center";
  ctx.fillText(d.name, f.x, f.y + 28);
}

function drawEffects() {
  particles.forEach(p => {
    ctx.globalAlpha = Math.max(0, p.life / 25);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  });

  texts.forEach(t => {
    ctx.globalAlpha = Math.max(0, t.life / 40);
    ctx.fillStyle = t.color;
    ctx.font = "bold 20px Arial";
    ctx.textAlign = "center";
    ctx.fillText(t.text, t.x, t.y);
  });

  ctx.globalAlpha = 1;
}

function draw() {
  drawBackground();
  if (player) drawFighter(player);
  if (enemy) drawFighter(enemy);
  drawEffects();
}

/* MAIN LOOP */

function gameLoop(timestamp) {
  if (!running || paused || gameOver) return;

  // O'yin tezligi brauzer FPS ga bog'liq bo'lib qolmasligi uchun
  const delta = lastFrame ? Math.min((timestamp - lastFrame) / 16.67, 2) : 1;
  lastFrame = timestamp;

  updateFacing();
  updatePlayer();
  updateEnemy();

  updateFighter(player);
  updateFighter(enemy);

  checkHits();
  updateEffects();

  // Timer taxminan real sekundlarda ishlaydi.
  timerFrames += delta;
  if (timerFrames >= 60) {
    timerFrames -= 60;
    timeLeft--;
    $("timer").textContent = timeLeft;

    if (timeLeft <= 0) {
      if (player.health > enemy.health) endGame("player");
      else if (enemy.health > player.health) endGame("enemy");
      else endGame("draw");
    }
  }

  draw();

  if (running && !paused && !gameOver) {
    animationId = requestAnimationFrame(gameLoop);
  }
}

/* KEYBOARD */

document.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();

  if ([" ", "arrowup", "arrowleft", "arrowright"].includes(key)) {
    event.preventDefault();
  }

  if (key === "escape") {
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else {
      togglePause();
    }
    return;
  }

  keys[key] = true;

  if (key === "w" || key === "arrowup") {
    jump();
  }

  if (key === " " && !event.repeat) {
    player.block = true;
  }
});

document.addEventListener("keyup", event => {
  const key = event.key.toLowerCase();
  keys[key] = false;

  if (key === " ") {
    player.block = false;
  }
});

/* BUTTONS */

startBtn.addEventListener("click", () => {
  if (paused && !gameOver) {
    paused = false;
    $("pauseBtn").textContent = "Ⅱ PAUSE";
    hideOverlay();
    lastFrame = 0;
    gameLoop(0);
  } else {
    startGame();
  }
});

$("pauseBtn").addEventListener("click", togglePause);
$("restartBtn").addEventListener("click", startGame);

difficultySelect.addEventListener("change", () => {
  updateDifficulty();

  if (!running) setupFighters();
});

playerSelect.addEventListener("change", () => {
  if (!running) setupFighters();
});

enemySelect.addEventListener("change", () => {
  if (!running) setupFighters();
});

$("fullscreenBtn").addEventListener("click", async () => {
  try {
    if (!document.fullscreenElement) {
      await $("game").requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch (error) {
    console.error("Fullscreen error:", error);
  }
});

document.addEventListener("fullscreenchange", () => {
  $("fullscreenBtn").textContent = document.fullscreenElement
    ? "✕ EXIT FULLSCREEN"
    : "⛶ FULLSCREEN";
});

/* INITIALIZATION */

updateDifficulty();
setupFighters();
draw();

showOverlay(
  "WELCOME TO THE ARENA",
  "READY TO FIGHT?",
  "Jangchini tanlang va qiyinlik darajasini belgilang!",
  "START FIGHT"
);
