const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const shell = document.getElementById("game-shell");
const wrapper = document.getElementById("canvas-wrapper");
const vignette = document.getElementById("vignette");
const levelUpBanner = document.getElementById("levelup-banner");
const coinPill = document.getElementById("coin-pill");

const scoreEl = document.getElementById("score");
const midLabelEl = document.getElementById("mid-label");
const xpFillEl = document.getElementById("xp-fill");
const highScoreEl = document.getElementById("high-score");
const coinsEl = document.getElementById("coins");

const menuOverlay = document.getElementById("menu-overlay");
const tutorialOverlay = document.getElementById("tutorial-overlay");
const settingsOverlay = document.getElementById("settings-overlay");
const goalsOverlay = document.getElementById("goals-overlay");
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
  slow: { icon: "🐢", title: "SLOW-MO", desc: "Slow down game speed (8s)", cost: 30, dur: 8000 },
  magnet: { icon: "🧲", title: "MAGNET", desc: "Pulls bonus coins toward you", cost: 35, dur: 10000 },
  double: { icon: "✨", title: "2X SCORE", desc: "Double points on nodes & golden nodes (12s)", cost: 35, dur: 12000 }
};

// 12 Skins with distinct neon palettes
const SKINS = [
  { id: "cyan", name: "Cyber Cyan", head: "#00e5ff", body: "#0284c7", trail: "#00e5ff", cost: 0 },
  { id: "magenta", name: "Synth Magenta", head: "#ff2a85", body: "#9333ea", trail: "#ff2a85", cost: 50 },
  { id: "matrix", name: "Matrix Green", head: "#4ade80", body: "#15803d", trail: "#22c55e", cost: 80 },
  { id: "gold", name: "Solar Gold", head: "#fde047", body: "#d97706", trail: "#facc15", cost: 120 },
  { id: "crimson", name: "Crimson Flux", head: "#ff4d4f", body: "#be123c", trail: "#fb7185", cost: 160 },
  { id: "chroma", name: "Chroma Pulse", head: "#34d399", body: "#818cf8", trail: "#a78bfa", cost: 200 },
  { id: "arctic", name: "Arctic Ice", head: "#e0f2fe", body: "#38bdf8", trail: "#bae6fd", cost: 240 },
  { id: "toxic", name: "Toxic Lime", head: "#bef264", body: "#4d7c0f", trail: "#a3e635", cost: 280 },
  { id: "violet", name: "Void Violet", head: "#e879f9", body: "#581c87", trail: "#d946ef", cost: 320 },
  { id: "lava", name: "Magma Core", head: "#fb923c", body: "#991b1b", trail: "#f97316", cost: 360 },
  { id: "teal", name: "Hyper Teal", head: "#2dd4bf", body: "#115e59", trail: "#14b8a6", cost: 400 },
  { id: "phantom", name: "White Phantom", head: "#ffffff", body: "#64748b", trail: "#cbd5e1", cost: 500 }
];

const CALENDAR_REWARDS = [20, 30, 40, 50, 60, 80, 150];

const TETRIS_SHAPES = [
  [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }],
  [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 }],
  [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }]
];

const DAILY_MISSIONS_DEF = [
  { id: "eat20", label: "Eat 20 food nodes", target: 20, reward: 30 },
  { id: "lvl5", label: "Reach Level 5", target: 5, reward: 50 },
  { id: "score300", label: "Score 300 points", target: 300, reward: 80 }
];

const ACH_DEF = [
  { id: "p100", label: "First 100 Points", reward: 20 },
  { id: "combo10", label: "10 Food Pickups in 1 Run", reward: 30 },
  { id: "p1000", label: "1,000 Total Points", reward: 60 },
  { id: "g10", label: "10 Games Played", reward: 40 },
  { id: "streak5", label: "5-Day Login Streak", reward: 50 }
];

function getRank(s) {
  if (s >= 600) return "Cyber Legend";
  if (s >= 350) return "Neon Phantom";
  if (s >= 150) return "Grid Viper";
  return "Rookie Runner";
}

function todayStr() { return new Date().toDateString(); }
function yesterdayStr() { return new Date(Date.now() - 86400000).toDateString(); }

// Persistent State
let highScore = Number(localStorage.getItem("cs_highScore")) || 0;
let coins = Number(localStorage.getItem("cs_coins")) || 40;
let ownedSkins = JSON.parse(localStorage.getItem("cs_skins") || '["cyan"]');
let activeSkinId = localStorage.getItem("cs_activeSkin") || "cyan";
let charges = JSON.parse(localStorage.getItem("cs_charges") || '{"shield":1,"slow":0,"magnet":0,"double":0}');
let upgrades = JSON.parse(localStorage.getItem("cs_upgrades") || '{"magnetRange":1,"magnetDur":1}');
let coinBoostUntil = Number(localStorage.getItem("cs_coinBoostUntil")) || 0;
let chestReadyAt = Number(localStorage.getItem("cs_chestReadyAt")) || 0;
let chestDay = localStorage.getItem("cs_chestDay") || todayStr();
let chestLeft = Number(localStorage.getItem("cs_chestLeft") ?? 3);
let streak = Number(localStorage.getItem("cs_streak")) || 0;
let lastDaily = localStorage.getItem("cs_lastDaily") || "";
let topScores = JSON.parse(localStorage.getItem("cs_topScores") || "[]");
let stats = JSON.parse(localStorage.getItem("cs_stats") || '{"totalPoints":0,"gamesPlayed":0,"foodEaten":0,"highestLevel":1,"totalCoins":40}');
let unlockedAch = JSON.parse(localStorage.getItem("cs_ach") || "[]");
let tutorialDone = localStorage.getItem("cs_tutDone") === "1";

let settings = JSON.parse(localStorage.getItem("cs_settings") || '{"sfxVol":80,"musicVol":40,"swipeMin":18,"dpadSize":"medium","vibration":true,"muted":false}');
if (!settings.dpadSize) settings.dpadSize = "medium";

let missionState = JSON.parse(localStorage.getItem("cs_missions") || "null");
if (!missionState || missionState.date !== todayStr()) {
  missionState = { date: todayStr(), progress: { eat20: 0, lvl5: 1, score300: 0 }, claimed: {} };
  localStorage.setItem("cs_missions", JSON.stringify(missionState));
}

if (chestDay !== todayStr()) {
  chestDay = todayStr(); chestLeft = 3;
  localStorage.setItem("cs_chestDay", chestDay); localStorage.setItem("cs_chestLeft", chestLeft);
}

// Runtime State
let gameMode = "survival";
let snake = [], food = { x: 10, y: 10 }, goldenNode = null, drop = null, barriers = [];
let magnetCoins = [], bossLaser = null;
let dx = 1, dy = 0, inputQueue = [];
let score = 0, level = 1, nodesEaten = 0, celebratedBest = false;
let coinsPaidForScore = 0, lastEarnedCoins = 0;
let combo = 1, lastEatTime = 0, timeAttackLeft = 60, timeAttackTimer = null;
let gameLoop = null, currentLoopSpeed = 210, gridPulse = 0, crashFlash = false;
let isRunning = false, isPaused = false, usedRevive = false;
let returnTo = menuOverlay, reviveInterval = null, activeLoadoutType = "shield";
let particles = [], popups = [];
const buffs = { shieldUntil: 0, slowUntil: 0, magnetUntil: 0, doubleUntil: 0 };

// Audio Engine (SFX + Ambient Synth Loop)
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null, musicTimer = null;
function ensureAudio() {
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === "suspended") audioCtx.resume();
}

function playTone(freq, duration = 0.08, type = "sine", baseVol = 0.1) {
  if (settings.muted || settings.sfxVol <= 0) return;
  try {
    ensureAudio();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(baseVol * (settings.sfxVol / 100), audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + duration);
  } catch (_) {}
}

function startAmbientMusic() {
  clearInterval(musicTimer);
  const notes = [110, 130.8, 146.8, 164.8];
  let idx = 0;
  musicTimer = setInterval(() => {
    if (!isRunning || isPaused || settings.muted || settings.musicVol <= 0) return;
    try {
      ensureAudio();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(notes[idx++ % notes.length], audioCtx.currentTime);
      gain.gain.setValueAtTime(0.03 * (settings.musicVol / 100), audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.45);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(); osc.stop(audioCtx.currentTime + 0.45);
    } catch (_) {}
  }, 520);
}

function saveSettings() { localStorage.setItem("cs_settings", JSON.stringify(settings)); }
function vibrate(ms) { if (settings.vibration && navigator.vibrate) navigator.vibrate(ms); }
function saveCoins() { coinsEl.textContent = coins; localStorage.setItem("cs_coins", coins); }
function saveStats() { localStorage.setItem("cs_stats", JSON.stringify(stats)); }
function getCoinMult() { return Date.now() < coinBoostUntil ? 2 : 1; }
function awardCoins(baseAmount) {
  const earned = baseAmount * getCoinMult();
  coins += earned; stats.totalCoins += earned;
  saveCoins(); saveStats(); return earned;
}
function saveCharges() { localStorage.setItem("cs_charges", JSON.stringify(charges)); updateBuffSlots(); }
function saveMissions() { localStorage.setItem("cs_missions", JSON.stringify(missionState)); updateDailyUI(); }
function getSkin() { return SKINS.find((s) => s.id === activeSkinId) || SKINS[0]; }
function getMagnetPull() { return 12 + (upgrades.magnetRange - 1) * 8; }
function getPowerDuration(type) {
  return type === "magnet" ? POWER_META.magnet.dur + (upgrades.magnetDur - 1) * 2000 : POWER_META[type].dur;
}

function applyDpadSize() {
  dPad.classList.remove("dpad-small", "dpad-medium", "dpad-large");
  dPad.classList.add(`dpad-${settings.dpadSize || "medium"}`);
}

function setGameUIVisible(visible) {
  ingameControls.classList.toggle("hidden-ui", !visible);
  dPad.classList.toggle("hidden-ui", !visible);
}

function hideAll() {
  [menuOverlay, tutorialOverlay, settingsOverlay, goalsOverlay, shopOverlay, loadoutOverlay, pauseOverlay, gameoverOverlay, adOverlay].forEach((e) =>
    e.classList.add("hidden")
  );
  clearInterval(reviveInterval);
}

function showBanner(text, duration = 950) {
  levelUpBanner.textContent = text;
  levelUpBanner.classList.add("show");
  wrapper.classList.add("level-flash");
  setTimeout(() => { levelUpBanner.classList.remove("show"); wrapper.classList.remove("level-flash"); }, duration);
}

function flyCoinsFromElement(sourceEl, count = 6) {
  const from = sourceEl.getBoundingClientRect(), to = coinPill.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    el.className = "flying-coin"; el.textContent = "🪙";
    el.style.left = `${from.left + from.width / 2}px`; el.style.top = `${from.top + from.height / 2}px`;
    document.body.appendChild(el);
    setTimeout(() => {
      el.style.transform = `translate(${to.left - from.left + (Math.random() * 20 - 10)}px, ${to.top - from.top + (Math.random() * 14 - 7)}px) scale(0.7)`;
      el.style.opacity = "0";
    }, i * 55);
    setTimeout(() => el.remove(), 650 + i * 55);
  }
  setTimeout(() => { coinPill.classList.add("bump"); setTimeout(() => coinPill.classList.remove("bump"), 180); }, 450);
}

function spawnParticles(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, s = 1.2 + Math.random() * 2.8;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, color, size: 2 + Math.random() * 2.5 });
  }
}

function spawnPopup(x, y, text, color = "#fde047") { popups.push({ x, y, text, color, life: 1 }); }

function isOccupied(x, y) {
  return (
    snake.some((s) => s.x === x && s.y === y) ||
    barriers.some((b) => b.x === x && b.y === y) ||
    (food && food.x === x && food.y === y) ||
    (goldenNode && goldenNode.x === x && goldenNode.y === y) ||
    (drop && drop.x === x && drop.y === y)
  );
}

function getRandomEmptyCell() {
  const empty = [];
  for (let x = 0; x < TILE_COUNT; x++)
    for (let y = 0; y < TILE_COUNT; y++)
      if (!isOccupied(x, y)) empty.push({ x, y });
  return empty.length ? empty[Math.floor(Math.random() * empty.length)] : null;
}

function spawnFood() { const c = getRandomEmptyCell(); if (c) food = c; }
function maybeSpawnGoldenNode() {
  if (goldenNode || Math.random() > 0.22) return;
  const c = getRandomEmptyCell();
  if (c) goldenNode = { x: c.x, y: c.y, created: Date.now(), duration: 5000 };
}
function maybeSpawnDrop() {
  if (drop || Math.random() > 0.2) return;
  const c = getRandomEmptyCell(); if (!c) return;
  const types = ["shield", "slow", "magnet", "double"];
  drop = { x: c.x, y: c.y, type: types[Math.floor(Math.random() * types.length)], expires: Date.now() + 9000 };
}

function spawnBarriersForLevel() {
  if (gameMode !== "survival" || level < 2 || barriers.length >= 3) return;
  const head = snake[0], shape = TETRIS_SHAPES[Math.floor(Math.random() * TETRIS_SHAPES.length)], now = Date.now();
  for (let tries = 0; tries < 25; tries++) {
    const ox = 2 + Math.floor(Math.random() * (TILE_COUNT - 6));
    const oy = 2 + Math.floor(Math.random() * (TILE_COUNT - 6));
    const cells = shape.map((c) => ({ x: ox + c.x, y: oy + c.y }));
    if (!cells.some((c) => isOccupied(c.x, c.y) || Math.abs(c.x - head.x) + Math.abs(c.y - head.y) < 5)) {
      cells.forEach((c) => barriers.push({ x: c.x, y: c.y, expires: now + 10000 }));
      break;
    }
  }
}

function maybeSpawnBossLaser() {
  if (gameMode !== "survival" || level < 5 || bossLaser || Math.random() > 0.015) return;
  bossLaser = { isRow: Math.random() < 0.5, index: 2 + Math.floor(Math.random() * (TILE_COUNT - 4)), created: Date.now(), warnMs: 1800, fireMs: 1600 };
  showBanner("⚠️ BOSS SWEEP!", 900);
}

function unlockAchievement(id) {
  if (unlockedAch.includes(id)) return;
  const def = ACH_DEF.find((a) => a.id === id); if (!def) return;
  unlockedAch.push(id); localStorage.setItem("cs_ach", JSON.stringify(unlockedAch));
  awardCoins(def.reward); spawnPopup(200, 95, `🏅 ${def.label} +${def.reward}🪙`, "#4ade80");
}

function updateBuffSlots() {
  const now = Date.now();
  ["shield", "slow", "magnet", "double"].forEach((key) => {
    const el = document.getElementById(`slot-${key}`), until = buffs[`${key}Until`], icon = POWER_META[key].icon;
    el.classList.remove("active", "ready");
    if (until > now) { el.classList.add("active"); el.innerHTML = `${icon} <span>${Math.ceil((until - now) / 1000)}s</span>`; }
    else if (charges[key] > 0) { el.classList.add("ready"); el.innerHTML = `${icon} <span>x${charges[key]}</span>`; }
    else el.innerHTML = `${icon} <span>x0</span>`;
  });
}

function activatePowerUp(type) {
  const now = Date.now();
  buffs[`${type}Until`] = Math.max(buffs[`${type}Until`], now) + getPowerDuration(type);
  if (type === "slow" && isRunning) runLoop();
  playTone(620, 0.16, "triangle", 0.12); updateBuffSlots();
}

function openLoadout(type) {
  activeLoadoutType = type;
  const meta = POWER_META[type];
  document.getElementById("loadout-title").textContent = `${meta.icon} ${meta.title}`;
  document.getElementById("loadout-desc").textContent = `${meta.desc} (${Math.round(getPowerDuration(type) / 1000)}s)`;
  const useBtn = document.getElementById("loadout-use-btn");
  useBtn.textContent = `USE 1 CHARGE (${charges[type]} owned)`; useBtn.disabled = charges[type] <= 0;
  document.getElementById("loadout-buy-btn").textContent = `BUY 1 FOR 🪙 ${meta.cost}`;
  returnTo = isRunning ? "game" : menuOverlay;
  if (isRunning) isPaused = true;
  hideAll(); loadoutOverlay.classList.remove("hidden");
}

function updateChestUI() {
  const now = Date.now();
  if (chestLeft <= 0) {
    chestBtn.disabled = true; chestBtn.classList.remove("chest-pulse");
    chestBtn.textContent = "COME BACK TOMORROW"; chestMeta.textContent = "Daily limit reached (0/3 left)";
  } else if (now < chestReadyAt) {
    const secs = Math.ceil((chestReadyAt - now) / 1000);
    chestBtn.disabled = true; chestBtn.classList.remove("chest-pulse");
    chestBtn.textContent = `⏳ ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
    chestMeta.textContent = `Cooldown active • ${chestLeft}/3 left today`;
  } else {
    chestBtn.disabled = false; chestBtn.classList.add("chest-pulse");
    chestBtn.textContent = "🎬 FREE COINS"; chestMeta.textContent = `Random 15–80🪙 • ${chestLeft}/3 left today`;
  }
}

function getNextDailyReward() {
  const dayIndex = lastDaily === yesterdayStr() ? streak % 7 : 0;
  return CALENDAR_REWARDS[dayIndex];
}

function updateDailyUI() {
  const today = todayStr();
  const displayStreak = lastDaily === today || lastDaily === yesterdayStr() ? streak : 0;
  const reward = getNextDailyReward();
  document.getElementById("streak-label").textContent = `🔥 Day ${displayStreak}/7`;
  const claimBtn = document.getElementById("daily-claim-btn");
  claimBtn.textContent = lastDaily === today ? "✓ Claimed" : `Claim +${reward}🪙`;
  claimBtn.disabled = lastDaily === today;
  const doneCount = DAILY_MISSIONS_DEF.filter((m) => missionState.claimed[m.id]).length;
  document.getElementById("mission-summary").textContent = `🎯 ${doneCount}/3 Missions Done`;
}

function renderGoals() {
  const mEl = document.getElementById("gtab-missions");
  mEl.innerHTML = DAILY_MISSIONS_DEF.map((m) => {
    const prog = Math.min(m.target, missionState.progress[m.id] || 0);
    const done = prog >= m.target, claimed = !!missionState.claimed[m.id];
    return `<div class="shop-item">
      <div><strong>${m.label}</strong><small>${prog}/${m.target} • Reward: +${m.reward}🪙</small></div>
      <button class="btn-mini" data-mclaim="${m.id}" ${done && !claimed ? "" : "disabled"}>${claimed ? "✓ DONE" : (done ? "CLAIM" : `${prog}/${m.target}`)}</button>
    </div>`;
  }).join("");
  mEl.querySelectorAll("[data-mclaim]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = DAILY_MISSIONS_DEF.find((x) => x.id === btn.dataset.mclaim);
      if (!m || missionState.claimed[m.id]) return;
      missionState.claimed[m.id] = true; awardCoins(m.reward); saveMissions();
      playTone(680, 0.14, "triangle"); flyCoinsFromElement(btn, 5); renderGoals();
    });
  });

  const today = todayStr();
  const activeDay = lastDaily === today ? ((streak - 1) % 7) + 1 : (lastDaily === yesterdayStr() ? (streak % 7) + 1 : 1);
  document.getElementById("gtab-calendar").innerHTML = `<div class="cal-grid">` + CALENDAR_REWARDS.map((amt, i) => {
    const d = i + 1;
    const isClaimed = (lastDaily === today && d <= activeDay) || (lastDaily === yesterdayStr() && d < activeDay);
    const isToday = lastDaily !== today && d === activeDay;
    return `<div class="cal-day ${isClaimed ? "claimed" : ""} ${isToday ? "today" : ""}"><strong>DAY ${d}</strong><div>${isClaimed ? "✓" : `🪙${amt}`}</div></div>`;
  }).join("") + `</div><small class="chest-meta" style="margin-top:6px;">Log in daily to reach Day 7 (+150🪙!)</small>`;

  document.getElementById("gtab-ach").innerHTML = ACH_DEF.map((a) => {
    const ok = unlockedAch.includes(a.id);
    return `<div class="shop-item"><div><strong>${ok ? "🏅" : "🔒"} ${a.label}</strong><small>Reward: +${a.reward}🪙</small></div>
      <span class="btn-mini" style="opacity:${ok ? 1 : 0.45}">${ok ? "DONE" : "LOCKED"}</span></div>`;
  }).join("");

  document.getElementById("gtab-stats").innerHTML = `
    <div class="shop-item"><div><strong>Total Games Played</strong><small>All modes combined</small></div><strong>${stats.gamesPlayed}</strong></div>
    <div class="shop-item"><div><strong>Total Food Eaten</strong><small>Lifetime nodes collected</small></div><strong>${stats.foodEaten || 0}</strong></div>
    <div class="shop-item"><div><strong>Highest Level Reached</strong><small>Personal record</small></div><strong>LVL ${stats.highestLevel || 1}</strong></div>
    <div class="shop-item"><div><strong>Total Coins Earned</strong><small>Lifetime earnings</small></div><strong>🪙 ${stats.totalCoins || 0}</strong></div>`;

  const bEl = document.getElementById("gtab-board");
  bEl.innerHTML = !topScores.length
    ? `<div class="shop-item"><div><strong>No runs recorded yet</strong><small>Play a run to claim #1</small></div></div>`
    : topScores.map((r, i) => `<div class="shop-item"><div><strong>#${i + 1} • ${r.score} pts</strong><small>${r.mode.toUpperCase()} • ${r.date}</small></div><span class="btn-mini">${getRank(r.score).split(" ")[0]}</span></div>`).join("");
}

function renderUpgrades() {
  const el = document.getElementById("upgrades-list");
  const rCost = upgrades.magnetRange * 60, dCost = upgrades.magnetDur * 60;
  el.innerHTML = `
    <div class="shop-item">
      <div><strong>🧲 Magnet Pull Speed</strong><small>Level ${upgrades.magnetRange}/5 • Stronger coin pull</small></div>
      <button class="btn-mini" id="upg-range-btn" ${upgrades.magnetRange >= 5 ? "disabled" : ""}>${upgrades.magnetRange >= 5 ? "MAX" : `🪙 ${rCost}`}</button>
    </div>
    <div class="shop-item">
      <div><strong>⏱️ Magnet Duration</strong><small>Level ${upgrades.magnetDur}/5 • ${Math.round(getPowerDuration("magnet") / 1000)}s active</small></div>
      <button class="btn-mini" id="upg-dur-btn" ${upgrades.magnetDur >= 5 ? "disabled" : ""}>${upgrades.magnetDur >= 5 ? "MAX" : `🪙 ${dCost}`}</button>
    </div>`;
  document.getElementById("upg-range-btn")?.addEventListener("click", () => {
    if (upgrades.magnetRange >= 5 || coins < rCost) return;
    coins -= rCost; upgrades.magnetRange++; localStorage.setItem("cs_upgrades", JSON.stringify(upgrades));
    saveCoins(); playTone(640, 0.12, "triangle"); renderUpgrades();
  });
  document.getElementById("upg-dur-btn")?.addEventListener("click", () => {
    if (upgrades.magnetDur >= 5 || coins < dCost) return;
    coins -= dCost; upgrades.magnetDur++; localStorage.setItem("cs_upgrades", JSON.stringify(upgrades));
    saveCoins(); playTone(640, 0.12, "triangle"); renderUpgrades();
  });
}

function getSpeed() {
  if (gameMode === "zen") return Date.now() < buffs.slowUntil ? 290 : 210;
  const base = Math.max(65, 210 - (level - 1) * 14);
  return Date.now() < buffs.slowUntil ? Math.round(base * 1.55) : base;
}

function initGame() {
  snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
  dx = 1; dy = 0; inputQueue = [];
  score = 0; coinsPaidForScore = 0; level = 1; nodesEaten = 0; celebratedBest = false; combo = 1;
  usedRevive = false; crashFlash = false; drop = null; goldenNode = null; barriers = []; magnetCoins = []; bossLaser = null;
  particles = []; popups = []; timeAttackLeft = 60;
  buffs.shieldUntil = 0; buffs.slowUntil = 0; buffs.magnetUntil = 0; buffs.doubleUntil = 0;
  scoreEl.textContent = score;
  midLabelEl.innerHTML = gameMode === "time" ? `TIME <span id="level">60s</span>` : `LVL <span id="level">1</span>`;
  xpFillEl.style.width = "0%";
  spawnFood(); updateBuffSlots(); draw();
}

function startTimeAttackClock() {
  clearInterval(timeAttackTimer);
  if (gameMode !== "time") return;
  timeAttackTimer = setInterval(() => {
    if (!isRunning || isPaused) return;
    timeAttackLeft--;
    const lvlSpan = document.getElementById("level");
    if (lvlSpan) lvlSpan.textContent = `${timeAttackLeft}s`;
    xpFillEl.style.width = `${(timeAttackLeft / 60) * 100}%`;
    if (timeAttackLeft <= 0) { clearInterval(timeAttackTimer); triggerCrash(true); }
  }, 1000);
}

function startGame() {
  if (!tutorialDone) { hideAll(); tutorialOverlay.classList.remove("hidden"); return; }
  playTone(440, 0.08, "square");
  initGame(); isRunning = true; isPaused = false;
  setGameUIVisible(true); hideAll();
  runLoop(); startTimeAttackClock(); startAmbientMusic();
}

function runLoop() {
  clearInterval(gameLoop);
  currentLoopSpeed = getSpeed();
  gameLoop = setInterval(() => {
    if (!isPaused && isRunning) {
      update(); draw(); updateBuffSlots();
      if (getSpeed() !== currentLoopSpeed && isRunning) runLoop();
    }
  }, currentLoopSpeed);
}

function pauseGame() {
  if (!isRunning || isPaused) return;
  isPaused = true; hideAll(); pauseOverlay.classList.remove("hidden");
}

function enqueueDir(dir) {
  if (!isRunning || isPaused) return;
  const map = { UP: { x: 0, y: -1 }, DOWN: { x: 0, y: 1 }, LEFT: { x: -1, y: 0 }, RIGHT: { x: 1, y: 0 } };
  const next = map[dir];
  const last = inputQueue.length > 0 ? inputQueue[inputQueue.length - 1] : { x: dx, y: dy };
  if ((next.x === -last.x && next.y === -last.y) || (next.x === last.x && next.y === last.y)) return;
  if (inputQueue.length < 2) inputQueue.push(next);
}

function checkMidRunBest() {
  if (!celebratedBest && highScore > 0 && score > highScore) {
    celebratedBest = true; showBanner("🏆 NEW BEST!", 1100);
    spawnParticles(200, 140, "#fde047", 22);
    playTone(587, 0.1, "square"); setTimeout(() => playTone(880, 0.2, "square"), 90);
  }
}

function update() {
  if (inputQueue.length > 0) { const m = inputQueue.shift(); dx = m.x; dy = m.y; }
  const now = Date.now();
  barriers = barriers.filter((b) => b.expires > now);

  const hasShield = now < buffs.shieldUntil || gameMode === "zen";
  let head = { x: snake[0].x + dx, y: snake[0].y + dy };
  const willEat = head.x === food.x && head.y === food.y;

  if (hasShield) {
    head.x = (head.x + TILE_COUNT) % TILE_COUNT;
    head.y = (head.y + TILE_COUNT) % TILE_COUNT;
  } else {
    if (head.x < 0 || head.x >= TILE_COUNT || head.y < 0 || head.y >= TILE_COUNT) return triggerCrash();
    const body = willEat ? snake : snake.slice(0, -1);
    if (body.some((s) => s.x === head.x && s.y === head.y) || barriers.some((b) => b.x === head.x && b.y === head.y)) return triggerCrash();
  }

  maybeSpawnBossLaser();
  if (bossLaser) {
    const age = now - bossLaser.created;
    const isFiring = age >= bossLaser.warnMs && age < bossLaser.warnMs + bossLaser.fireMs;
    if (isFiring && !hasShield && (bossLaser.isRow ? head.y === bossLaser.index : head.x === bossLaser.index)) return triggerCrash();
    if (age >= bossLaser.warnMs + bossLaser.fireMs) {
      bossLaser = null;
      const bonus = awardCoins(10);
      spawnPopup(200, 120, `BOSS DODGED +${bonus}🪙`, "#4ade80");
    }
  }

  snake.unshift(head);
  const nearWall = head.x <= 1 || head.x >= TILE_COUNT - 2 || head.y <= 1 || head.y >= TILE_COUNT - 2;
  const nearBody = snake.slice(2).some((s) => Math.abs(s.x - head.x) + Math.abs(s.y - head.y) <= 1);
  vignette.classList.toggle("danger", (nearWall || nearBody) && !hasShield);

  particles.push({ x: head.x * GRID_SIZE + 10, y: head.y * GRID_SIZE + 10, vx: 0, vy: 0, life: 0.4, color: getSkin().trail, size: 2.8 });

  if (goldenNode && now - goldenNode.created > goldenNode.duration) goldenNode = null;
  if (goldenNode && head.x === goldenNode.x && head.y === goldenNode.y) {
    const gPts = 35 * (now < buffs.doubleUntil ? 2 : 1), gCoins = awardCoins(5);
    score += gPts; scoreEl.textContent = score;
    playTone(760, 0.14, "triangle", 0.12);
    spawnParticles(goldenNode.x * GRID_SIZE + 10, goldenNode.y * GRID_SIZE + 10, "#fde047", 20);
    spawnPopup(goldenNode.x * GRID_SIZE + 10, goldenNode.y * GRID_SIZE, `+${gPts} +${gCoins}🪙!`, "#fde047");
    goldenNode = null; checkMidRunBest();
  }

  if (drop && drop.expires < now) drop = null;
  if (drop && head.x === drop.x && head.y === drop.y) {
    activatePowerUp(drop.type);
    spawnParticles(drop.x * GRID_SIZE + 10, drop.y * GRID_SIZE + 10, "#a855f7", 14);
    spawnPopup(drop.x * GRID_SIZE + 10, drop.y * GRID_SIZE, drop.type.toUpperCase() + "!", "#c4b5fd");
    drop = null;
  }

  if (now < buffs.magnetUntil && magnetCoins.length < 3 && Math.random() < 0.25) {
    const cell = getRandomEmptyCell();
    if (cell) magnetCoins.push({ x: cell.x * GRID_SIZE + 10, y: cell.y * GRID_SIZE + 10 });
  }
  const hx = head.x * GRID_SIZE + 10, hy = head.y * GRID_SIZE + 10;
  magnetCoins = magnetCoins.filter((c) => {
    const dist = Math.hypot(hx - c.x, hy - c.y);
    if (dist < 18) { spawnPopup(hx, hy, `+${awardCoins(1)}🪙`, "#fde047"); return false; }
    if (now < buffs.magnetUntil) { c.x += ((hx - c.x) / dist) * getMagnetPull(); c.y += ((hy - c.y) / dist) * getMagnetPull(); }
    return true;
  });

  if (willEat) {
    nodesEaten++; stats.foodEaten = (stats.foodEaten || 0) + 1; saveStats();
    combo = now - lastEatTime < 3000 ? Math.min(4, combo + 1) : 1; lastEatTime = now;
    const pts = 10 * (now < buffs.doubleUntil ? 2 : 1) * combo;
    score += pts; scoreEl.textContent = score;
    if (gameMode !== "time") xpFillEl.style.width = `${((score % 50) / 50) * 100}%`;
    checkMidRunBest();

    missionState.progress.eat20 = Math.max(missionState.progress.eat20, nodesEaten);
    missionState.progress.score300 = Math.max(missionState.progress.score300, score);
    if (score >= 100) unlockAchievement("p100");
    if (nodesEaten >= 10) unlockAchievement("combo10");

    let leveledUp = false;
    while (gameMode !== "time" && score >= level * 50) { level++; leveledUp = true; }
    if (leveledUp) {
      const lvlSpan = document.getElementById("level");
      if (lvlSpan) lvlSpan.textContent = level;
      stats.highestLevel = Math.max(stats.highestLevel || 1, level); saveStats();
      missionState.progress.lvl5 = Math.max(missionState.progress.lvl5, level);
      showBanner(`LEVEL ${level}!`); spawnBarriersForLevel();
      playTone(523, 0.1, "square"); setTimeout(() => playTone(784, 0.16, "square"), 90); runLoop();
    }
    saveMissions();

    playTone(500 + combo * 90, 0.08, "triangle", 0.1);
    spawnParticles(food.x * GRID_SIZE + 10, food.y * GRID_SIZE + 10, "#ff2a85", 16);
    spawnPopup(food.x * GRID_SIZE + 10, food.y * GRID_SIZE, combo > 1 ? `+${pts} x${combo}!` : `+${pts}`, "#ff2a85");
    spawnFood(); maybeSpawnDrop(); maybeSpawnGoldenNode();
  } else snake.pop();
}

function triggerCrash(timeUp = false) {
  isRunning = false; clearInterval(gameLoop); clearInterval(timeAttackTimer); crashFlash = !timeUp;
  if (!timeUp) { shell.classList.add("shake"); playTone(130, 0.25, "sawtooth", 0.12); vibrate(60); }
  draw();
  setTimeout(() => { shell.classList.remove("shake"); vignette.classList.remove("danger"); showGameOver(timeUp); }, timeUp ? 120 : 420);
}

function showGameOver(timeUp = false) {
  const unpaidScore = Math.max(0, score - coinsPaidForScore);
  lastEarnedCoins = awardCoins(Math.floor(unpaidScore / 10));
  coinsPaidForScore = score;

  stats.gamesPlayed++; stats.totalPoints += unpaidScore; saveStats();
  if (stats.gamesPlayed >= 10) unlockAchievement("g10");
  if (stats.totalPoints >= 1000) unlockAchievement("p1000");

  if (score > 0) {
    topScores.push({ score, mode: gameMode, date: new Date().toLocaleDateString() });
    topScores.sort((a, b) => b.score - a.score); topScores = topScores.slice(0, 5);
    localStorage.setItem("cs_topScores", JSON.stringify(topScores));
  }

  if (score > highScore) {
    highScore = score; localStorage.setItem("cs_highScore", highScore); highScoreEl.textContent = highScore;
    document.getElementById("gameover-title").textContent = "🏆 NEW BEST!";
  } else document.getElementById("gameover-title").textContent = timeUp ? "⏱️ TIME'S UP!" : "SYSTEM CRASH";

  document.getElementById("gameover-score-big").textContent = score;
  document.getElementById("gameover-subtitle").innerHTML = `<span class="rank-badge">${getRank(score)}</span><br>Earned +${lastEarnedCoins}🪙`;
  document.getElementById("revive-score").textContent = score;
  document.getElementById("base-coin-amt").textContent = lastEarnedCoins;
  document.getElementById("double-coin-amt").textContent = lastEarnedCoins * 2;
  document.getElementById("double-coins-btn").style.display = lastEarnedCoins > 0 ? "block" : "none";

  const reviveBtn = document.getElementById("revive-ad-btn");
  if (!usedRevive && score > 0 && !timeUp) {
    reviveBtn.style.display = "block"; let t = 5;
    document.getElementById("revive-timer").textContent = t;
    reviveInterval = setInterval(() => {
      t--;
      if (t <= 0) { clearInterval(reviveInterval); reviveBtn.style.display = "none"; }
      else document.getElementById("revive-timer").textContent = t;
    }, 1000);
  } else reviveBtn.style.display = "none";

  setGameUIVisible(false); hideAll(); gameoverOverlay.classList.remove("hidden");
}

function revivePlayer() {
  usedRevive = true; crashFlash = false;
  snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
  dx = 1; dy = 0; inputQueue = []; bossLaser = null;
  buffs.shieldUntil = Date.now() + 3000;
  isRunning = true; isPaused = false;
  setGameUIVisible(true); hideAll(); runLoop();
}

function draw() {
  gridPulse += 0.08;
  ctx.fillStyle = "#060914";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = `rgba(0, 229, 255, ${0.18 + Math.sin(gridPulse) * 0.05})`;
  ctx.lineWidth = 0.6;
  for (let i = 0; i <= TILE_COUNT; i++) {
    ctx.beginPath(); ctx.moveTo(i * GRID_SIZE, 0); ctx.lineTo(i * GRID_SIZE, canvas.height); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * GRID_SIZE); ctx.lineTo(canvas.width, i * GRID_SIZE); ctx.stroke();
  }

  if (bossLaser) {
    const isFiring = Date.now() - bossLaser.created >= bossLaser.warnMs;
    ctx.fillStyle = isFiring ? "rgba(255, 77, 79, 0.8)" : `rgba(255, 77, 79, ${0.16 + Math.abs(Math.sin(gridPulse * 4)) * 0.2})`;
    if (bossLaser.isRow) ctx.fillRect(0, bossLaser.index * GRID_SIZE, canvas.width, GRID_SIZE);
    else ctx.fillRect(bossLaser.index * GRID_SIZE, 0, GRID_SIZE, canvas.height);
  }

  const nowDraw = Date.now();
  barriers.forEach((b) => {
    const alpha = b.expires - nowDraw < 2000 ? (Math.sin(gridPulse * 5) > 0 ? 0.9 : 0.25) : 0.95;
    const x = b.x * GRID_SIZE, y = b.y * GRID_SIZE;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.fillStyle = "#334155"; ctx.fillRect(x + 1, y + 1, GRID_SIZE - 2, GRID_SIZE - 2);
    ctx.fillStyle = "#64748b"; ctx.fillRect(x + 1, y + 1, GRID_SIZE - 2, 3); ctx.fillRect(x + 1, y + 1, 3, GRID_SIZE - 2);
    ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 1.5; ctx.strokeRect(x + 2, y + 2, GRID_SIZE - 4, GRID_SIZE - 4);
    ctx.restore();
  });

  magnetCoins.forEach((c) => {
    ctx.fillStyle = "#fde047"; ctx.shadowColor = "#fde047"; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(c.x, c.y, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  });

  particles = particles.filter((p) => p.life > 0.05);
  particles.forEach((p) => {
    p.x += p.vx; p.y += p.vy; p.life -= 0.06;
    ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 1;

  if (drop) {
    ctx.font = "16px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(POWER_META[drop.type].icon, drop.x * GRID_SIZE + 10, drop.y * GRID_SIZE + 11);
  }

  if (goldenNode) {
    const pct = Math.max(0, 1 - (nowDraw - goldenNode.created) / goldenNode.duration);
    const gx = goldenNode.x * GRID_SIZE + 10, gy = goldenNode.y * GRID_SIZE + 10;
    ctx.strokeStyle = "#fde047"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(gx, gy, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct); ctx.stroke();
    ctx.fillStyle = "#fde047"; ctx.shadowColor = "#fde047"; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(gx, gy, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  }

  const fx = food.x * GRID_SIZE + 10, fy = food.y * GRID_SIZE + 10;
  const ringR = 8 + ((gridPulse * 4) % 7);
  ctx.strokeStyle = `rgba(255, 42, 133, ${Math.max(0, 0.7 - (ringR - 8) / 7)})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(fx, fy, ringR, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ff2a85"; ctx.shadowColor = "#ff2a85"; ctx.shadowBlur = 16;
  ctx.beginPath(); ctx.arc(fx, fy, 6.4 + Math.sin(gridPulse * 2) * 1.1, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;

  const skin = getSkin(), hasShield = nowDraw < buffs.shieldUntil;
  snake.forEach((seg, i) => {
    const isHead = i === 0;
    const taper = Math.min(4.5, (i / Math.max(1, snake.length)) * 4);
    const size = GRID_SIZE - 3 - taper, offset = (GRID_SIZE - size) / 2;
    const sx = seg.x * GRID_SIZE + offset, sy = seg.y * GRID_SIZE + offset;

    if (crashFlash) {
      ctx.fillStyle = "#ff4d4f";
    } else {
      const grad = ctx.createLinearGradient(sx, sy, sx + size, sy + size);
      grad.addColorStop(0, isHead ? skin.head : skin.trail);
      grad.addColorStop(1, skin.body);
      ctx.fillStyle = grad;
      ctx.globalAlpha = Math.max(0.55, 1 - (i / Math.max(1, snake.length)) * 0.4);
    }
    ctx.shadowColor = crashFlash ? "#ff4d4f" : (isHead ? skin.head : "transparent");
    ctx.shadowBlur = isHead ? 15 : 0;
    ctx.beginPath(); ctx.roundRect(sx, sy, size, size, 6); ctx.fill();
    ctx.globalAlpha = 1;

    if (isHead && !crashFlash) {
      ctx.shadowBlur = 0; ctx.fillStyle = "#ffffff";
      const cx = seg.x * GRID_SIZE + 10, cy = seg.y * GRID_SIZE + 10;
      ctx.beginPath(); ctx.arc(cx + dx * 3.5 - dy * 3.5, cy + dy * 3.5 + dx * 3.5, 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + dx * 3.5 + dy * 3.5, cy + dy * 3.5 - dx * 3.5, 1.9, 0, Math.PI * 2); ctx.fill();
      if (hasShield) { ctx.strokeStyle = "#00e5ff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.stroke(); }
    }
  });
  ctx.shadowBlur = 0;

  popups = popups.filter((p) => p.life > 0.05);
  popups.forEach((p) => {
    p.y -= 1.2; p.life -= 0.04;
    ctx.globalAlpha = Math.max(0, p.life); ctx.font = "bold 13px Orbitron, sans-serif";
    ctx.fillStyle = p.color; ctx.textAlign = "center"; ctx.fillText(p.text, p.x, p.y);
  });
  ctx.globalAlpha = 1;
}

function showRewardedAd(onReward) {
  playTone(360, 0.06, "triangle");
  hideAll(); adOverlay.classList.remove("hidden");
  let rem = 3;
  document.getElementById("ad-timer").textContent = rem; document.getElementById("ad-bar").style.width = "0%";
  const iv = setInterval(() => {
    rem--; document.getElementById("ad-timer").textContent = Math.max(0, rem);
    document.getElementById("ad-bar").style.width = `${((3 - rem) / 3) * 100}%`;
    if (rem <= 0) { clearInterval(iv); adOverlay.classList.add("hidden"); onReward(); }
  }, 1000);
}

function renderSkins() {
  const list = document.getElementById("skins-list");
  list.innerHTML = SKINS.map((s) => {
    const owned = ownedSkins.includes(s.id), active = activeSkinId === s.id;
    const preview = `<span class="skin-preview">
      <span class="skin-seg" style="width:12px;height:12px;background:${s.head};box-shadow:0 0 6px ${s.head}"></span>
      <span class="skin-seg" style="width:10px;height:10px;background:${s.trail}"></span>
      <span class="skin-seg" style="width:8px;height:8px;background:${s.body}"></span>
    </span>`;
    return `<div class="shop-item">
      <div><strong>${preview}${s.name}</strong><small>${owned ? (active ? "Equipped" : "Owned") : `🔒 ${s.cost} coins`}</small></div>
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

// Settings Wiring
const sfxSlider = document.getElementById("sfx-slider"), musicSlider = document.getElementById("music-slider");
const dpadSizeSelect = document.getElementById("dpad-size-select");
const swipeSelect = document.getElementById("swipe-select"), vibBtn = document.getElementById("vib-toggle-btn");

function syncSettingsUI() {
  sfxSlider.value = settings.sfxVol; document.getElementById("sfx-val").textContent = `${settings.sfxVol}%`;
  musicSlider.value = settings.musicVol; document.getElementById("music-val").textContent = `${settings.musicVol}%`;
  dpadSizeSelect.value = settings.dpadSize || "medium";
  swipeSelect.value = String(settings.swipeMin);
  vibBtn.textContent = settings.vibration ? "ON" : "OFF";
  document.getElementById("mute-btn").textContent = settings.muted ? "🔇" : "🔊";
  applyDpadSize();
}

sfxSlider.addEventListener("input", () => { settings.sfxVol = Number(sfxSlider.value); saveSettings(); syncSettingsUI(); });
musicSlider.addEventListener("input", () => { settings.musicVol = Number(musicSlider.value); saveSettings(); syncSettingsUI(); });
dpadSizeSelect.addEventListener("change", () => { settings.dpadSize = dpadSizeSelect.value; saveSettings(); applyDpadSize(); });
swipeSelect.addEventListener("change", () => { settings.swipeMin = Number(swipeSelect.value); saveSettings(); });
vibBtn.addEventListener("click", () => { settings.vibration = !settings.vibration; saveSettings(); syncSettingsUI(); });
document.getElementById("replay-tut-btn").addEventListener("click", () => { hideAll(); tutorialOverlay.classList.remove("hidden"); });
document.getElementById("reset-data-btn").addEventListener("click", () => {
  if (confirm("Reset ALL Cyber Snake scores, coins, skins, and stats? This cannot be undone.")) {
    localStorage.clear(); location.reload();
  }
});
document.getElementById("open-settings-btn").addEventListener("click", () => {
  returnTo = isRunning ? "game" : menuOverlay; if (isRunning) isPaused = true;
  syncSettingsUI(); hideAll(); settingsOverlay.classList.remove("hidden");
});
document.getElementById("close-settings-btn").addEventListener("click", () => {
  hideAll(); if (returnTo === "game") { isPaused = false; runLoop(); } else returnTo.classList.remove("hidden");
});
document.getElementById("tutorial-done-btn").addEventListener("click", () => {
  tutorialDone = true; localStorage.setItem("cs_tutDone", "1"); startGame();
});

// Auto-pause on backgrounding app/tab
document.addEventListener("visibilitychange", () => { if (document.hidden && isRunning && !isPaused) pauseGame(); });

// Controls
document.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
  if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") enqueueDir("UP");
  if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") enqueueDir("DOWN");
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") enqueueDir("LEFT");
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") enqueueDir("RIGHT");
  if ((e.key === " " || e.key === "Enter") && !gameoverOverlay.classList.contains("hidden")) startGame();
  else if (e.key === " " && isRunning) { if (isPaused) { isPaused = false; hideAll(); runLoop(); } else pauseGame(); }
});

document.querySelectorAll(".d-btn").forEach((btn) => {
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault(); btn.classList.add("pressed"); enqueueDir(btn.dataset.dir);
    setTimeout(() => btn.classList.remove("pressed"), 110);
  });
});

let tx = 0, ty = 0;
canvas.addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
canvas.addEventListener("touchmove", (e) => {
  if (!isRunning || isPaused) return;
  e.preventDefault();
  const dxT = e.touches[0].clientX - tx, dyT = e.touches[0].clientY - ty;
  if (Math.abs(dxT) < settings.swipeMin && Math.abs(dyT) < settings.swipeMin) return;
  enqueueDir(Math.abs(dxT) > Math.abs(dyT) ? (dxT > 0 ? "RIGHT" : "LEFT") : (dyT > 0 ? "DOWN" : "UP"));
  tx = e.touches[0].clientX; ty = e.touches[0].clientY;
}, { passive: false });

// Main UI Wiring
document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active"); gameMode = btn.dataset.mode; playTone(460, 0.05, "triangle");
  });
});
document.getElementById("mute-btn").addEventListener("click", () => { settings.muted = !settings.muted; saveSettings(); syncSettingsUI(); });
document.getElementById("play-btn").addEventListener("click", startGame);
document.getElementById("retry-btn").addEventListener("click", startGame);
document.getElementById("resume-btn").addEventListener("click", () => { isPaused = false; hideAll(); runLoop(); });
document.getElementById("pause-btn").addEventListener("click", () => { if (isRunning) isPaused ? (isPaused = false, hideAll(), runLoop()) : pauseGame(); });

document.getElementById("open-goals-btn").addEventListener("click", () => { renderGoals(); hideAll(); goalsOverlay.classList.remove("hidden"); });
document.getElementById("close-goals-btn").addEventListener("click", () => { hideAll(); menuOverlay.classList.remove("hidden"); });
document.querySelectorAll(".goal-tab-btn").forEach((tb) => {
  tb.addEventListener("click", () => {
    document.querySelectorAll(".goal-tab-btn").forEach((b) => b.classList.remove("active"));
    ["missions", "calendar", "ach", "stats", "board"].forEach((id) => document.getElementById(`gtab-${id}`).classList.add("hidden"));
    tb.classList.add("active"); document.getElementById(`gtab-${tb.dataset.gtab}`).classList.remove("hidden");
  });
});

document.querySelectorAll("[data-slot]").forEach((btn) => btn.addEventListener("click", () => openLoadout(btn.dataset.slot)));
document.getElementById("loadout-use-btn").addEventListener("click", () => {
  if (charges[activeLoadoutType] <= 0) return;
  charges[activeLoadoutType]--; saveCharges(); activatePowerUp(activeLoadoutType);
  hideAll(); if (returnTo === "game") { isPaused = false; runLoop(); } else menuOverlay.classList.remove("hidden");
});
document.getElementById("loadout-ad-btn").addEventListener("click", () => showRewardedAd(() => {
  charges[activeLoadoutType]++; saveCharges(); openLoadout(activeLoadoutType);
}));
document.getElementById("loadout-buy-btn").addEventListener("click", () => {
  const cost = POWER_META[activeLoadoutType].cost; if (coins < cost) return;
  coins -= cost; saveCoins(); charges[activeLoadoutType]++; saveCharges(); openLoadout(activeLoadoutType);
});
document.getElementById("loadout-close-btn").addEventListener("click", () => {
  hideAll(); if (returnTo === "game") { isPaused = false; runLoop(); } else menuOverlay.classList.remove("hidden");
});

const openShop = (from) => { returnTo = from; if (isRunning) isPaused = true; renderSkins(); renderUpgrades(); hideAll(); shopOverlay.classList.remove("hidden"); };
document.getElementById("open-shop-btn").addEventListener("click", () => openShop(menuOverlay));
document.getElementById("pause-shop-btn").addEventListener("click", () => openShop(pauseOverlay));
document.getElementById("ingame-shop-btn").addEventListener("click", () => openShop(isRunning ? "game" : menuOverlay));
document.getElementById("close-shop-btn").addEventListener("click", () => {
  hideAll(); if (returnTo === "game") { isPaused = false; runLoop(); } else returnTo.classList.remove("hidden");
});

document.querySelectorAll(".tab-btn").forEach((tb) => {
  tb.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".shop-panel").forEach((p) => p.classList.add("hidden"));
    tb.classList.add("active"); document.getElementById(`tab-${tb.dataset.tab}`).classList.remove("hidden");
  });
});

document.querySelectorAll("[data-buy-charge]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const cost = Number(btn.dataset.cost); if (coins < cost) return;
    coins -= cost; saveCoins(); charges[btn.dataset.buyCharge]++; saveCharges(); playTone(580, 0.1, "triangle");
  });
});
document.querySelectorAll("[data-ad-charge]").forEach((btn) => {
  btn.addEventListener("click", () => showRewardedAd(() => {
    charges[btn.dataset.adCharge]++; saveCharges(); hideAll(); shopOverlay.classList.remove("hidden");
  }));
});
document.getElementById("ad-coin-boost-btn").addEventListener("click", () => showRewardedAd(() => {
  coinBoostUntil = Date.now() + 10 * 60 * 1000; localStorage.setItem("cs_coinBoostUntil", coinBoostUntil);
  hideAll(); shopOverlay.classList.remove("hidden");
}));

chestBtn.addEventListener("click", () => {
  if (chestLeft <= 0 || Date.now() < chestReadyAt) return;
  showRewardedAd(() => {
    const reward = 15 + Math.floor(Math.random() * 66);
    coins += reward; stats.totalCoins += reward; saveCoins(); saveStats();
    chestLeft--; chestReadyAt = Date.now() + 3 * 60 * 1000;
    localStorage.setItem("cs_chestLeft", chestLeft); localStorage.setItem("cs_chestReadyAt", chestReadyAt);
    playTone(720, 0.16, "triangle"); flyCoinsFromElement(chestBtn, 7); updateChestUI();
    hideAll(); menuOverlay.classList.remove("hidden");
  });
});

document.getElementById("daily-claim-btn").addEventListener("click", (e) => {
  const today = todayStr(); if (lastDaily === today) return;
  const reward = getNextDailyReward();
  streak = lastDaily === yesterdayStr() ? streak + 1 : 1; lastDaily = today;
  localStorage.setItem("cs_lastDaily", lastDaily); localStorage.setItem("cs_streak", streak);
  if (streak >= 5) unlockAchievement("streak5");
  coins += reward; stats.totalCoins += reward; saveCoins(); saveStats();
  playTone(680, 0.14, "triangle"); flyCoinsFromElement(e.target, 6); updateDailyUI();
});

document.getElementById("revive-ad-btn").addEventListener("click", () => showRewardedAd(revivePlayer));
document.getElementById("double-coins-btn").addEventListener("click", () => showRewardedAd(() => {
  coins += lastEarnedCoins; stats.totalCoins += lastEarnedCoins; saveCoins(); saveStats();
  document.getElementById("double-coins-btn").style.display = "none";
  flyCoinsFromElement(coinPill, 5); gameoverOverlay.classList.remove("hidden");
}));
document.getElementById("home-btn").addEventListener("click", () => {
  isRunning = false; clearInterval(gameLoop); clearInterval(timeAttackTimer);
  setGameUIVisible(false); hideAll(); menuOverlay.classList.remove("hidden");
});
document.getElementById("gameover-home-btn").addEventListener("click", () => {
  setGameUIVisible(false); hideAll(); menuOverlay.classList.remove("hidden");
});

// Register PWA Service Worker for Offline Support
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

// Boot
highScoreEl.textContent = highScore;
coinsEl.textContent = coins;
syncSettingsUI();
updateDailyUI();
updateChestUI();
setInterval(updateChestUI, 1000);
initGame();