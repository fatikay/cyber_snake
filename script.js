const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const shell = document.getElementById("game-shell");
const wrapper = document.getElementById("canvas-wrapper");
const vignette = document.getElementById("vignette");
const levelUpBanner = document.getElementById("levelup-banner");
const coinPill = document.getElementById("coin-pill");

const scoreEl = document.getElementById("score");
const levelEl = document.getElementById("level");
const xpFillEl = document.getElementById("xp-fill");
const highScoreEl = document.getElementById("high-score");
const coinsEl = document.getElementById("coins");

const menuOverlay = document.getElementById("menu-overlay");
const shopOverlay = document.getElementById("shop-overlay");
const loadoutOverlay = document.getElementById("loadout-overlay");
const pauseOverlay = document.getElementById("pause-overlay");
const gameoverOverlay = document.getElementById("gameover-overlay");
const adOverlay = document.getElementById("ad-overlay");
const ingameControls = document.getElementById("ingame-controls");
const dPad = document.getElementById("d-pad");
const chestBtn = document.getElementById("chest-btn");
const chestMeta = document.getElementById("chest-meta");

const GRID_SIZE = 20;
const TILE_COUNT = canvas.width / GRID_SIZE;

const POWER_META = {
  shield: { icon: "🛡️", title: "SHIELD", desc: "Pass through walls, barriers & tail (10s)", cost: 40, dur: 10000 },
  slow: { icon: "🐢", title: "SLOW-MO", desc: "Cut game speed in half (8s)", cost: 30, dur: 8000 },
  magnet: { icon: "🧲", title: "MAGNET", desc: "Auto-pull bonus coins during run (10s)", cost: 35, dur: 10000 },
  double: { icon: "✨", title: "2X SCORE", desc: "Double points on every node eaten (12s)", cost: 35, dur: 12000 }
};

const SKINS = [
  { id: "cyan", name: "Cyber Cyan", head: "#00e5ff", body: "#0284c7", trail: "#00e5ff", cost: 0 },
  { id: "magenta", name: "Synth Magenta", head: "#ff2a85", body: "#9333ea", trail: "#ff2a85", cost: 50 },
  { id: "matrix", name: "Matrix Green", head: "#4ade80", body: "#15803d", trail: "#22c55e", cost: 80 },
  { id: "gold", name: "Solar Gold", head: "#fde047", body: "#d97706", trail: "#facc15", cost: 120 },
  { id: "crimson", name: "Crimson Flux", head: "#ff4d4f", body: "#be123c", trail: "#fb7185", cost: 180 },
  { id: "chroma", name: "Chroma Pulse", head: "#34d399", body: "#818cf8", trail: "#a78bfa", cost: 250 }
];

function getRank(s) {
  if (s >= 600) return "Cyber Legend";
  if (s >= 350) return "Neon Phantom";
  if (s >= 150) return "Grid Viper";
  return "Rookie Runner";
}

// Persistent State
let highScore = Number(localStorage.getItem("cs_highScore")) || 0;
let coins = Number(localStorage.getItem("cs_coins")) || 40;
let ownedSkins = JSON.parse(localStorage.getItem("cs_skins") || '["cyan"]');
let activeSkinId = localStorage.getItem("cs_activeSkin") || "cyan";
let charges = JSON.parse(localStorage.getItem("cs_charges") || '{"shield":1,"slow":0,"magnet":0,"double":0}');
let coinBoostUntil = Number(localStorage.getItem("cs_coinBoostUntil")) || 0;
let chestReadyAt = Number(localStorage.getItem("cs_chestReadyAt")) || 0;
let chestDay = localStorage.getItem("cs_chestDay") || new Date().toDateString();
let chestLeft = Number(localStorage.getItem("cs_chestLeft") ?? 3);
let streak = Number(localStorage.getItem("cs_streak")) || 1;
let lastDaily = localStorage.getItem("cs_lastDaily") || "";
let soundMuted = false;

if (chestDay !== new Date().toDateString()) {
  chestDay = new Date().toDateString();
  chestLeft = 3;
  localStorage.setItem("cs_chestDay", chestDay);
  localStorage.setItem("cs_chestLeft", chestLeft);
}

// Runtime State
let snake = [], food = { x: 10, y: 10 }, goldenNode = null, drop = null, barriers = [];
let dx = 1, dy = 0, inputQueue = [];
let score = 0, level = 1, nodesEaten = 0, missionClaimed = false, celebratedBest = false;
let combo = 1, lastEatTime = 0, lastEarnedCoins = 0;
let gameLoop = null, gridPulse = 0, crashFlash = false;
let isRunning = false, isPaused = false, usedRevive = false;
let returnTo = menuOverlay, reviveInterval = null, activeLoadoutType = "shield";
let particles = [], popups = [];
const buffs = { shieldUntil: 0, slowUntil: 0, magnetUntil: 0, doubleUntil: 0 };

// Synth SFX
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;
function playTone(freq, duration = 0.08, type = "sine", vol = 0.08) {
  if (soundMuted) return;
  try {
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (_) {}
}

function vibrate(ms) { if (navigator.vibrate) navigator.vibrate(ms); }
function saveCoins() { coinsEl.textContent = coins; localStorage.setItem("cs_coins", coins); }
function saveCharges() { localStorage.setItem("cs_charges", JSON.stringify(charges)); updateBuffSlots(); }
function getSkin() { return SKINS.find((s) => s.id === activeSkinId) || SKINS[0]; }

function setGameUIVisible(visible) {
  ingameControls.classList.toggle("hidden-ui", !visible);
  dPad.classList.toggle("hidden-ui", !visible);
}

function hideAll() {
  [menuOverlay, shopOverlay, loadoutOverlay, pauseOverlay, gameoverOverlay, adOverlay].forEach((e) =>
    e.classList.add("hidden")
  );
  clearInterval(reviveInterval);
}

function showBanner(text, duration = 950) {
  levelUpBanner.textContent = text;
  levelUpBanner.classList.add("show");
  wrapper.classList.add("level-flash");
  setTimeout(() => {
    levelUpBanner.classList.remove("show");
    wrapper.classList.remove("level-flash");
  }, duration);
}

function flyCoinsFromElement(sourceEl, count = 6) {
  const from = sourceEl.getBoundingClientRect();
  const to = coinPill.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    el.className = "flying-coin";
    el.textContent = "🪙";
    el.style.left = `${from.left + from.width / 2}px`;
    el.style.top = `${from.top + from.height / 2}px`;
    document.body.appendChild(el);
    setTimeout(() => {
      el.style.transform = `translate(${to.left - from.left + (Math.random() * 20 - 10)}px, ${to.top - from.top + (Math.random() * 14 - 7)}px) scale(0.7)`;
      el.style.opacity = "0";
    }, i * 55);
    setTimeout(() => el.remove(), 650 + i * 55);
  }
  setTimeout(() => {
    coinPill.classList.add("bump");
    setTimeout(() => coinPill.classList.remove("bump"), 180);
  }, 450);
}

function spawnParticles(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.2 + Math.random() * 2.8;
    particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, color, size: 2 + Math.random() * 2.5 });
  }
}

function spawnPopup(x, y, text, color = "#fde047") {
  popups.push({ x, y, text, color, life: 1 });
}

function isOccupied(x, y) {
  return snake.some((s) => s.x === x && s.y === y) || barriers.some((b) => b.x === x && b.y === y);
}

function spawnFood() {
  let ok = false;
  while (!ok) {
    food = { x: Math.floor(Math.random() * TILE_COUNT), y: Math.floor(Math.random() * TILE_COUNT) };
    ok = !isOccupied(food.x, food.y);
  }
}

function maybeSpawnGoldenNode() {
  if (goldenNode || Math.random() > 0.22) return;
  let x = 0, y = 0, tries = 0;
  do {
    x = 1 + Math.floor(Math.random() * (TILE_COUNT - 2));
    y = 1 + Math.floor(Math.random() * (TILE_COUNT - 2));
    tries++;
  } while (isOccupied(x, y) && tries < 20);
  goldenNode = { x, y, created: Date.now(), duration: 5000 };
}

function maybeSpawnDrop() {
  if (drop || Math.random() > 0.2) return;
  const types = ["shield", "slow", "magnet", "double"];
  drop = {
    x: Math.floor(Math.random() * TILE_COUNT),
    y: Math.floor(Math.random() * TILE_COUNT),
    type: types[Math.floor(Math.random() * types.length)],
    expires: Date.now() + 9000
  };
}

function spawnBarriersForLevel() {
  if (level < 2 || barriers.length >= 2) return;
  const head = snake[0];
  let x = 0, y = 0, tries = 0;
  do {
    x = 2 + Math.floor(Math.random() * (TILE_COUNT - 4));
    y = 2 + Math.floor(Math.random() * (TILE_COUNT - 4));
    tries++;
  } while ((isOccupied(x, y) || Math.abs(x - head.x) + Math.abs(y - head.y) < 5) && tries < 25);
  if (tries < 25) barriers.push({ x, y });
}

function updateBuffSlots() {
  const now = Date.now();
  ["shield", "slow", "magnet", "double"].forEach((key) => {
    const el = document.getElementById(`slot-${key}`);
    const until = buffs[`${key}Until`];
    const icon = POWER_META[key].icon;
    el.classList.remove("active", "ready");
    if (until > now) {
      el.classList.add("active");
      el.innerHTML = `${icon} <span>${Math.ceil((until - now) / 1000)}s</span>`;
    } else if (charges[key] > 0) {
      el.classList.add("ready");
      el.innerHTML = `${icon} <span>x${charges[key]}</span>`;
    } else {
      el.innerHTML = `${icon} <span>x0</span>`;
    }
  });
}

function activatePowerUp(type) {
  const now = Date.now();
  buffs[`${type}Until`] = Math.max(buffs[`${type}Until`], now) + POWER_META[type].dur;
  if (type === "slow" && isRunning) runLoop();
  playTone(620, 0.16, "triangle", 0.12);
  updateBuffSlots();
}

function openLoadout(type) {
  activeLoadoutType = type;
  const meta = POWER_META[type];
  document.getElementById("loadout-title").textContent = `${meta.icon} ${meta.title}`;
  document.getElementById("loadout-desc").textContent = meta.desc;
  const useBtn = document.getElementById("loadout-use-btn");
  useBtn.textContent = `USE 1 CHARGE (${charges[type]} owned)`;
  useBtn.disabled = charges[type] <= 0;
  document.getElementById("loadout-buy-btn").textContent = `BUY 1 FOR 🪙 ${meta.cost}`;

  returnTo = isRunning ? "game" : menuOverlay;
  if (isRunning) isPaused = true;
  hideAll();
  loadoutOverlay.classList.remove("hidden");
}

function updateChestUI() {
  const now = Date.now();
  if (chestLeft <= 0) {
    chestBtn.disabled = true; chestBtn.classList.remove("chest-pulse");
    chestBtn.textContent = "COME BACK TOMORROW";
    chestMeta.textContent = "Daily limit reached (0/3 left)";
  } else if (now < chestReadyAt) {
    const secs = Math.ceil((chestReadyAt - now) / 1000);
    chestBtn.disabled = true; chestBtn.classList.remove("chest-pulse");
    chestBtn.textContent = `⏳ ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
    chestMeta.textContent = `Cooldown active • ${chestLeft}/3 left today`;
  } else {
    chestBtn.disabled = false; chestBtn.classList.add("chest-pulse");
    chestBtn.textContent = "🎬 FREE COINS";
    chestMeta.textContent = `Random 15–80🪙 • ${chestLeft}/3 left today`;
  }
}

function getSpeed() {
  const base = Math.max(58, 128 - (level - 1) * 9);
  return Date.now() < buffs.slowUntil ? base * 1.55 : base;
}

function initGame() {
  snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
  dx = 1; dy = 0; inputQueue = [];
  score = 0; level = 1; nodesEaten = 0; missionClaimed = false; celebratedBest = false; combo = 1;
  usedRevive = false; crashFlash = false; drop = null; goldenNode = null; barriers = [];
  particles = []; popups = [];
  buffs.shieldUntil = 0; buffs.slowUntil = 0; buffs.magnetUntil = 0; buffs.doubleUntil = 0;
  scoreEl.textContent = score; levelEl.textContent = level; xpFillEl.style.width = "0%";
  spawnFood(); updateBuffSlots(); draw();
}

function startGame() {
  playTone(440, 0.08, "square");
  initGame();
  isRunning = true; isPaused = false;
  setGameUIVisible(true);
  hideAll();
  runLoop();
}

function runLoop() {
  clearInterval(gameLoop);
  gameLoop = setInterval(() => {
    if (!isPaused && isRunning) { update(); draw(); updateBuffSlots(); }
  }, getSpeed());
}

function enqueueDir(dir) {
  if (!isRunning || isPaused) return;
  const map = { UP: { x: 0, y: -1 }, DOWN: { x: 0, y: 1 }, LEFT: { x: -1, y: 0 }, RIGHT: { x: 1, y: 0 } };
  const next = map[dir];
  const last = inputQueue.length > 0 ? inputQueue[inputQueue.length - 1] : { x: dx, y: dy };
  if (next.x === -last.x && next.y === -last.y) return;
  if (next.x === last.x && next.y === last.y) return;
  if (inputQueue.length < 2) inputQueue.push(next);
}

function checkMidRunBest() {
  if (!celebratedBest && highScore > 0 && score > highScore) {
    celebratedBest = true;
    showBanner("🏆 NEW BEST!", 1100);
    spawnParticles(200, 140, "#fde047", 22);
    playTone(587, 0.1, "square");
    setTimeout(() => playTone(880, 0.2, "square"), 90);
  }
}

function update() {
  if (inputQueue.length > 0) {
    const move = inputQueue.shift();
    dx = move.x; dy = move.y;
  }

  const now = Date.now();
  const hasShield = now < buffs.shieldUntil;
  let head = { x: snake[0].x + dx, y: snake[0].y + dy };

  if (hasShield) {
    head.x = (head.x + TILE_COUNT) % TILE_COUNT;
    head.y = (head.y + TILE_COUNT) % TILE_COUNT;
  } else {
    if (head.x < 0 || head.x >= TILE_COUNT || head.y < 0 || head.y >= TILE_COUNT) return triggerCrash();
    if (snake.some((s) => s.x === head.x && s.y === head.y)) return triggerCrash();
    if (barriers.some((b) => b.x === head.x && b.y === head.y)) return triggerCrash();
  }

  snake.unshift(head);

  const nearWall = head.x <= 1 || head.x >= TILE_COUNT - 2 || head.y <= 1 || head.y >= TILE_COUNT - 2;
  const nearBody = snake.slice(2).some((s) => Math.abs(s.x - head.x) + Math.abs(s.y - head.y) <= 1);
  vignette.classList.toggle("danger", (nearWall || nearBody) && !hasShield);

  const skin = getSkin();
  particles.push({ x: head.x * GRID_SIZE + 10, y: head.y * GRID_SIZE + 10, vx: 0, vy: 0, life: 0.4, color: skin.trail, size: 2.8 });

  if (goldenNode && now - goldenNode.created > goldenNode.duration) goldenNode = null;
  if (goldenNode && head.x === goldenNode.x && head.y === goldenNode.y) {
    score += 35; coins += 5; saveCoins(); scoreEl.textContent = score;
    playTone(760, 0.14, "triangle", 0.12);
    spawnParticles(goldenNode.x * GRID_SIZE + 10, goldenNode.y * GRID_SIZE + 10, "#fde047", 20);
    spawnPopup(goldenNode.x * GRID_SIZE + 10, goldenNode.y * GRID_SIZE, "+35 +5🪙!", "#fde047");
    goldenNode = null;
    checkMidRunBest();
  }

  if (drop && drop.expires < now) drop = null;
  if (drop && head.x === drop.x && head.y === drop.y) {
    activatePowerUp(drop.type);
    spawnParticles(drop.x * GRID_SIZE + 10, drop.y * GRID_SIZE + 10, "#a855f7", 14);
    spawnPopup(drop.x * GRID_SIZE + 10, drop.y * GRID_SIZE, drop.type.toUpperCase() + "!", "#c4b5fd");
    drop = null;
  }

  if (now < buffs.magnetUntil && Math.random() < 0.2) {
    coins += 1; saveCoins();
    spawnPopup(head.x * GRID_SIZE + 10, head.y * GRID_SIZE, "+1🪙", "#fde047");
  }

  if (head.x === food.x && head.y === food.y) {
    nodesEaten++;
    combo = now - lastEatTime < 3000 ? Math.min(4, combo + 1) : 1;
    lastEatTime = now;
    const pts = 10 * (now < buffs.doubleUntil ? 2 : 1) * combo;
    score += pts; scoreEl.textContent = score;
    xpFillEl.style.width = `${((score % 50) / 50) * 100}%`;
    checkMidRunBest();

    if (score >= level * 50) {
      level++; levelEl.textContent = level;
      showBanner(`LEVEL ${level}!`);
      spawnBarriersForLevel();
      playTone(523, 0.1, "square");
      setTimeout(() => playTone(784, 0.16, "square"), 90);
      runLoop();
    }

    if (nodesEaten >= 15 && !missionClaimed) {
      missionClaimed = true; coins += 40; saveCoins();
      spawnPopup(200, 120, "MISSION +40🪙!", "#4ade80");
    }

    playTone(500 + combo * 90, 0.08, "triangle", 0.1);
    spawnParticles(food.x * GRID_SIZE + 10, food.y * GRID_SIZE + 10, "#ff2a85", 16);
    spawnPopup(food.x * GRID_SIZE + 10, food.y * GRID_SIZE, combo > 1 ? `+${pts} x${combo}!` : `+${pts}`, "#ff2a85");
    spawnFood(); maybeSpawnDrop(); maybeSpawnGoldenNode();
  } else {
    snake.pop();
  }
}

function triggerCrash() {
  isRunning = false; clearInterval(gameLoop); crashFlash = true;
  shell.classList.add("shake");
  playTone(130, 0.25, "sawtooth", 0.12);
  vibrate(60);
  draw();
  setTimeout(() => {
    shell.classList.remove("shake");
    vignette.classList.remove("danger");
    showGameOver();
  }, 420);
}

function showGameOver() {
  const coinMult = Date.now() < coinBoostUntil ? 2 : 1;
  lastEarnedCoins = Math.max(2, Math.floor(score / 10)) * coinMult;
  coins += lastEarnedCoins; saveCoins();

  if (score > highScore) {
    highScore = score; localStorage.setItem("cs_highScore", highScore); highScoreEl.textContent = highScore;
    document.getElementById("gameover-title").textContent = "🏆 NEW BEST!";
  } else {
    document.getElementById("gameover-title").textContent = "SYSTEM CRASH";
  }

  document.getElementById("gameover-subtitle").innerHTML =
    `<span class="rank-badge">${getRank(score)}</span><br>Score: ${score} • Earned +${lastEarnedCoins}🪙`;
  document.getElementById("revive-score").textContent = score;
  document.getElementById("base-coin-amt").textContent = lastEarnedCoins;
  document.getElementById("double-coin-amt").textContent = lastEarnedCoins * 2;
  document.getElementById("double-coins-btn").style.display = "block";

  const reviveBtn = document.getElementById("revive-ad-btn");
  if (!usedRevive && score > 0) {
    reviveBtn.style.display = "block";
    let t = 5;
    document.getElementById("revive-timer").textContent = t;
    reviveInterval = setInterval(() => {
      t--;
      if (t <= 0) { clearInterval(reviveInterval); reviveBtn.style.display = "none"; }
      else document.getElementById("revive-timer").textContent = t;
    }, 1000);
  } else {
    reviveBtn.style.display = "none";
  }

  setGameUIVisible(false);
  hideAll();
  gameoverOverlay.classList.remove("hidden");
}

function revivePlayer() {
  usedRevive = true; crashFlash = false;
  snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
  dx = 1; dy = 0; inputQueue = [];
  buffs.shieldUntil = Date.now() + 3000;
  isRunning = true; isPaused = false;
  setGameUIVisible(true);
  hideAll(); runLoop();
}

function draw() {
  gridPulse += 0.08;
  ctx.fillStyle = "#070b14";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = `rgba(0, 229, 255, ${0.2 + Math.sin(gridPulse) * 0.05})`;
  ctx.lineWidth = 0.6;
  for (let i = 0; i <= TILE_COUNT; i++) {
    ctx.beginPath(); ctx.moveTo(i * GRID_SIZE, 0); ctx.lineTo(i * GRID_SIZE, canvas.height); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * GRID_SIZE); ctx.lineTo(canvas.width, i * GRID_SIZE); ctx.stroke();
  }

  const bAlpha = 0.65 + Math.sin(gridPulse * 2) * 0.3;
  barriers.forEach((b) => {
    ctx.fillStyle = `rgba(255, 77, 79, ${bAlpha})`;
    ctx.beginPath();
    ctx.roundRect(b.x * GRID_SIZE + 2, b.y * GRID_SIZE + 2, GRID_SIZE - 4, GRID_SIZE - 4, 3);
    ctx.fill();
  });

  particles = particles.filter((p) => p.life > 0.05);
  particles.forEach((p) => {
    p.x += p.vx; p.y += p.vy; p.life -= 0.06;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 1;

  if (drop) {
    ctx.font = "16px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(POWER_META[drop.type].icon, drop.x * GRID_SIZE + 10, drop.y * GRID_SIZE + 11);
  }

  if (goldenNode) {
    const pct = Math.max(0, 1 - (Date.now() - goldenNode.created) / goldenNode.duration);
    const gx = goldenNode.x * GRID_SIZE + 10, gy = goldenNode.y * GRID_SIZE + 10;
    ctx.strokeStyle = "#fde047"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(gx, gy, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct); ctx.stroke();
    ctx.fillStyle = "#fde047"; ctx.shadowColor = "#fde047"; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(gx, gy, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }

  const foodRadius = 6.5 + Math.sin(gridPulse * 1.6) * 1.2;
  ctx.fillStyle = "#ff2a85"; ctx.shadowColor = "#ff2a85"; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.arc(food.x * GRID_SIZE + 10, food.y * GRID_SIZE + 10, foodRadius, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;

  const skin = getSkin();
  const hasShield = Date.now() < buffs.shieldUntil;
  snake.forEach((seg, i) => {
    const isHead = i === 0;
    const taper = Math.min(4.5, (i / snake.length) * 4);
    const size = GRID_SIZE - 3 - taper;
    const offset = (GRID_SIZE - size) / 2;
    ctx.fillStyle = crashFlash ? "#ff4d4f" : (isHead ? skin.head : skin.body);
    ctx.shadowColor = crashFlash ? "#ff4d4f" : (isHead ? skin.head : "transparent");
    ctx.shadowBlur = isHead ? 14 : 0;
    ctx.beginPath();
    ctx.roundRect(seg.x * GRID_SIZE + offset, seg.y * GRID_SIZE + offset, size, size, 5);
    ctx.fill();

    if (isHead && !crashFlash) {
      ctx.shadowBlur = 0; ctx.fillStyle = "#ffffff";
      const cx = seg.x * GRID_SIZE + 10, cy = seg.y * GRID_SIZE + 10;
      ctx.beginPath(); ctx.arc(cx + dx * 3.5 - dy * 3.5, cy + dy * 3.5 + dx * 3.5, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + dx * 3.5 + dy * 3.5, cy + dy * 3.5 - dx * 3.5, 1.8, 0, Math.PI * 2); ctx.fill();
      if (hasShield) {
        ctx.strokeStyle = "#00e5ff"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.stroke();
      }
    }
  });
  ctx.shadowBlur = 0;

  popups = popups.filter((p) => p.life > 0.05);
  popups.forEach((p) => {
    p.y -= 1.2; p.life -= 0.04;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.font = "bold 13px Orbitron, sans-serif"; ctx.fillStyle = p.color; ctx.textAlign = "center";
    ctx.fillText(p.text, p.x, p.y);
  });
  ctx.globalAlpha = 1;
}

function showRewardedAd(onReward) {
  playTone(360, 0.06, "triangle");
  hideAll(); adOverlay.classList.remove("hidden");
  let rem = 3;
  document.getElementById("ad-timer").textContent = rem;
  document.getElementById("ad-bar").style.width = "0%";
  const iv = setInterval(() => {
    rem--;
    document.getElementById("ad-timer").textContent = Math.max(0, rem);
    document.getElementById("ad-bar").style.width = `${((3 - rem) / 3) * 100}%`;
    if (rem <= 0) { clearInterval(iv); adOverlay.classList.add("hidden"); onReward(); }
  }, 1000);
}

function renderSkins() {
  const list = document.getElementById("skins-list");
  list.innerHTML = SKINS.map((s) => {
    const owned = ownedSkins.includes(s.id);
    const active = activeSkinId === s.id;
    return `<div class="shop-item">
      <div><strong><span class="skin-swatch" style="background:${owned ? `linear-gradient(135deg,${s.head},${s.body})` : "#334155"}"></span>${s.name}</strong>
      <small>${owned ? (active ? "Equipped" : "Owned") : `🔒 Unlock: ${s.cost} coins`}</small></div>
      <button class="btn-mini" data-skin="${s.id}" data-cost="${s.cost}">${active ? "✓ ON" : (owned ? "EQUIP" : `🪙 ${s.cost}`)}</button>
    </div>`;
  }).join("");

  list.querySelectorAll("[data-skin]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.skin, cost = Number(btn.dataset.cost);
      if (ownedSkins.includes(id)) activeSkinId = id;
      else if (coins >= cost) {
        coins -= cost; ownedSkins.push(id); activeSkinId = id;
        localStorage.setItem("cs_skins", JSON.stringify(ownedSkins)); saveCoins();
      } else return;
      localStorage.setItem("cs_activeSkin", activeSkinId);
      playTone(540, 0.08, "triangle"); renderSkins();
    });
  });
}

// Keyboard + Touch Controls
document.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
  if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") enqueueDir("UP");
  if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") enqueueDir("DOWN");
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") enqueueDir("LEFT");
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") enqueueDir("RIGHT");
  if ((e.key === " " || e.key === "Enter") && !gameoverOverlay.classList.contains("hidden")) startGame();
  else if (e.key === " " && isRunning) {
    isPaused = !isPaused;
    isPaused ? (hideAll(), pauseOverlay.classList.remove("hidden")) : (hideAll(), runLoop());
  }
});

document.querySelectorAll(".d-btn").forEach((btn) => {
  const trigger = (e) => {
    e.preventDefault(); btn.classList.add("pressed"); enqueueDir(btn.dataset.dir);
    setTimeout(() => btn.classList.remove("pressed"), 110);
  };
  btn.addEventListener("touchstart", trigger); btn.addEventListener("click", trigger);
});

let tx = 0, ty = 0;
canvas.addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
canvas.addEventListener("touchmove", (e) => {
  if (!isRunning || isPaused) return;
  e.preventDefault();
  const dxT = e.touches[0].clientX - tx, dyT = e.touches[0].clientY - ty;
  if (Math.abs(dxT) < 18 && Math.abs(dyT) < 18) return;
  enqueueDir(Math.abs(dxT) > Math.abs(dyT) ? (dxT > 0 ? "RIGHT" : "LEFT") : (dyT > 0 ? "DOWN" : "UP"));
  tx = e.touches[0].clientX; ty = e.touches[0].clientY;
}, { passive: false });

// UI Wiring
document.getElementById("mute-btn").addEventListener("click", () => {
  soundMuted = !soundMuted;
  document.getElementById("mute-btn").textContent = soundMuted ? "🔇" : "🔊";
});
document.getElementById("play-btn").addEventListener("click", startGame);
document.getElementById("retry-btn").addEventListener("click", startGame);
document.getElementById("resume-btn").addEventListener("click", () => { isPaused = false; hideAll(); runLoop(); });
document.getElementById("pause-btn").addEventListener("click", () => {
  if (!isRunning) return; isPaused = !isPaused;
  isPaused ? (hideAll(), pauseOverlay.classList.remove("hidden")) : (hideAll(), runLoop());
});

document.querySelectorAll("[data-slot]").forEach((btn) => btn.addEventListener("click", () => openLoadout(btn.dataset.slot)));
document.getElementById("loadout-use-btn").addEventListener("click", () => {
  if (charges[activeLoadoutType] <= 0) return;
  charges[activeLoadoutType]--; saveCharges(); activatePowerUp(activeLoadoutType);
  hideAll();
  if (returnTo === "game") { isPaused = false; runLoop(); } else menuOverlay.classList.remove("hidden");
});
document.getElementById("loadout-ad-btn").addEventListener("click", () => showRewardedAd(() => {
  charges[activeLoadoutType]++; saveCharges(); openLoadout(activeLoadoutType);
}));
document.getElementById("loadout-buy-btn").addEventListener("click", () => {
  const cost = POWER_META[activeLoadoutType].cost;
  if (coins < cost) return;
  coins -= cost; saveCoins(); charges[activeLoadoutType]++; saveCharges(); openLoadout(activeLoadoutType);
});
document.getElementById("loadout-close-btn").addEventListener("click", () => {
  hideAll();
  if (returnTo === "game") { isPaused = false; runLoop(); } else menuOverlay.classList.remove("hidden");
});

const openShop = (from) => { returnTo = from; if (isRunning) isPaused = true; renderSkins(); hideAll(); shopOverlay.classList.remove("hidden"); };
document.getElementById("open-shop-btn").addEventListener("click", () => openShop(menuOverlay));
document.getElementById("pause-shop-btn").addEventListener("click", () => openShop(pauseOverlay));
document.getElementById("ingame-shop-btn").addEventListener("click", () => openShop(isRunning ? "game" : menuOverlay));
document.getElementById("close-shop-btn").addEventListener("click", () => {
  hideAll();
  if (returnTo === "game") { isPaused = false; runLoop(); } else returnTo.classList.remove("hidden");
});

document.querySelectorAll(".tab-btn").forEach((tb) => {
  tb.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".shop-panel").forEach((p) => p.classList.add("hidden"));
    tb.classList.add("active");
    document.getElementById(`tab-${tb.dataset.tab}`).classList.remove("hidden");
  });
});

document.querySelectorAll("[data-buy-charge]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const cost = Number(btn.dataset.cost);
    if (coins < cost) return;
    coins -= cost; saveCoins(); charges[btn.dataset.buyCharge]++; saveCharges(); playTone(580, 0.1, "triangle");
  });
});

document.querySelectorAll("[data-ad-charge]").forEach((btn) => {
  btn.addEventListener("click", () => showRewardedAd(() => {
    charges[btn.dataset.adCharge]++; saveCharges(); hideAll(); shopOverlay.classList.remove("hidden");
  }));
});

document.getElementById("ad-coin-boost-btn").addEventListener("click", () => showRewardedAd(() => {
  coinBoostUntil = Date.now() + 10 * 60 * 1000;
  localStorage.setItem("cs_coinBoostUntil", coinBoostUntil);
  hideAll(); shopOverlay.classList.remove("hidden");
}));

chestBtn.addEventListener("click", () => {
  if (chestLeft <= 0 || Date.now() < chestReadyAt) return;
  showRewardedAd(() => {
    const reward = 15 + Math.floor(Math.random() * 66);
    coins += reward; saveCoins();
    chestLeft--; chestReadyAt = Date.now() + 3 * 60 * 1000;
    localStorage.setItem("cs_chestLeft", chestLeft); localStorage.setItem("cs_chestReadyAt", chestReadyAt);
    playTone(720, 0.16, "triangle"); flyCoinsFromElement(chestBtn, 7); updateChestUI();
    hideAll(); menuOverlay.classList.remove("hidden");
  });
});

document.getElementById("daily-claim-btn").addEventListener("click", (e) => {
  const today = new Date().toDateString();
  if (lastDaily === today) return;
  lastDaily = today; streak++;
  localStorage.setItem("cs_lastDaily", lastDaily); localStorage.setItem("cs_streak", streak);
  coins += 20; saveCoins(); playTone(680, 0.14, "triangle"); flyCoinsFromElement(e.target, 6);
  e.target.textContent = "✓ Claimed";
  document.getElementById("streak-label").textContent = `🔥 Streak: Day ${streak}`;
});

document.getElementById("revive-ad-btn").addEventListener("click", () => showRewardedAd(revivePlayer));
document.getElementById("double-coins-btn").addEventListener("click", () => showRewardedAd(() => {
  coins += lastEarnedCoins; saveCoins();
  document.getElementById("double-coins-btn").style.display = "none";
  flyCoinsFromElement(coinPill, 5);
  gameoverOverlay.classList.remove("hidden");
}));

document.getElementById("home-btn").addEventListener("click", () => {
  isRunning = false; clearInterval(gameLoop); setGameUIVisible(false); hideAll(); menuOverlay.classList.remove("hidden");
});
document.getElementById("gameover-home-btn").addEventListener("click", () => {
  setGameUIVisible(false); hideAll(); menuOverlay.classList.remove("hidden");
});

// Boot
highScoreEl.textContent = highScore;
coinsEl.textContent = coins;
document.getElementById("streak-label").textContent = `🔥 Streak: Day ${streak}`;
if (lastDaily === new Date().toDateString()) document.getElementById("daily-claim-btn").textContent = "✓ Claimed";
updateChestUI();
setInterval(updateChestUI, 1000);
initGame();