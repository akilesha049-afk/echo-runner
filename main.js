"use strict";

const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");
const canvasWrap = document.getElementById("canvas-wrap");
const overlay = document.getElementById("game-overlay");
const overlayKicker = document.getElementById("overlay-kicker");
const overlayTitle = document.getElementById("overlay-title");
const overlayCopy = document.getElementById("overlay-copy");
const loadingIndicator = document.getElementById("loading-indicator");
const startButton = document.getElementById("start-button");
const buttonLabel = document.getElementById("button-label");
const jumpButton = document.getElementById("jump-button");
const slideButton = document.getElementById("slide-button");
const scoreElement = document.getElementById("score");
const coinCountElement = document.getElementById("coin-count");
const bestScoreElement = document.getElementById("best-score");
const gameStatus = document.getElementById("game-status");
const campaignLevel = document.getElementById("campaign-level");
const campaignPhase = document.getElementById("campaign-phase");
const campaignCount = document.getElementById("campaign-count");
const campaignTrack = document.getElementById("campaign-track");
const campaignMistakes = document.getElementById("campaign-mistakes");
const campaignBoss = document.getElementById("campaign-boss");

if (!context) {
  throw new Error("Echo Runner requires an HTML5 canvas 2D context.");
}

const GAME_STATES = {
  LOADING: "loading",
  READY: "ready",
  RUNNING: "running",
  OVER: "over",
  COMPLETE: "complete",
};

const LEVELS = [
  {
    name: "TRAINING LOOP",
    speed: 350,
    phaseSpeed: 13,
    ramp: 3,
    spawnMin: 1.38,
    spawnMax: 1.83,
    spawnReduction: 0.08,
    heightMin: 22,
    heightMax: 34,
    heightGrowth: 3,
    widthMin: 20,
    widthMax: 32,
    skyTop: "#0b1c3c",
    skyBottom: "#102e58",
    ground: "#0a1831",
    obstacle: "#ff648f",
    obstacleHighlight: "#ffc0d1",
  },
  {
    name: "NEON DIVIDE",
    speed: 440,
    phaseSpeed: 17,
    ramp: 3.5,
    spawnMin: 1.13,
    spawnMax: 1.51,
    spawnReduction: 0.09,
    heightMin: 25,
    heightMax: 37,
    heightGrowth: 3,
    widthMin: 22,
    widthMax: 35,
    skyTop: "#11193f",
    skyBottom: "#251e61",
    ground: "#111738",
    obstacle: "#b779ff",
    obstacleHighlight: "#e1c0ff",
  },
  {
    name: "ECHO STORM",
    speed: 550,
    phaseSpeed: 20,
    ramp: 4.5,
    spawnMin: 0.97,
    spawnMax: 1.25,
    spawnReduction: 0.08,
    heightMin: 28,
    heightMax: 40,
    heightGrowth: 3,
    widthMin: 24,
    widthMax: 38,
    skyTop: "#19223e",
    skyBottom: "#4b234a",
    ground: "#20182e",
    obstacle: "#ff985f",
    obstacleHighlight: "#ffe0a6",
  },
  {
    name: "NIGHTMARE PROTOCOL",
    speed: 700,
    phaseSpeed: 24,
    ramp: 6,
    spawnMin: 0.87,
    spawnMax: 1.07,
    spawnReduction: 0.07,
    heightMin: 30,
    heightMax: 42,
    heightGrowth: 3,
    widthMin: 27,
    widthMax: 42,
    skyTop: "#271637",
    skyBottom: "#681f48",
    ground: "#29152e",
    obstacle: "#ff365f",
    obstacleHighlight: "#ffb2b7",
  },
];

const PHASES_PER_LEVEL = 5;
const CAMPAIGN_PHASES = LEVELS.length * PHASES_PER_LEVEL;
const TOTAL_PHASES = CAMPAIGN_PHASES + 1;
const PHASE_DISTANCE = 1600;
const SURVIVAL_PHASE_DISTANCE = PHASE_DISTANCE * 8;
const SURVIVAL_MAX_MISTAKES = 2;
const BOSS_MAX_HEALTH = 5;
const BOSS_ATTACK_PATTERNS = [
  {
    label: "GROUND SLAM · JUMP",
    hazards: [{ type: "stone", height: 48, width: 44, offset: 0 }],
  },
  {
    label: "SKY SWEEP · SLIDE",
    hazards: [{ type: "barrier", height: 16, width: 92, offset: 0 }],
  },
  {
    label: "TWIN FANGS · DOUBLE JUMP + SLIDE",
    hazards: [
      { type: "stone", height: 132, width: 42, offset: 0 },
      { type: "barrier", height: 16, width: 92, offset: 900 },
    ],
  },
  {
    label: "CROSS STRIKE · SLIDE + JUMP",
    hazards: [
      { type: "barrier", height: 16, width: 92, offset: 0 },
      { type: "box", height: 42, width: 40, offset: 900 },
    ],
  },
  {
    label: "RISING CLAW · DOUBLE JUMP",
    hazards: [
      { type: "box", height: 132, width: 42, offset: 0 },
      { type: "stone", height: 48, width: 44, offset: 900 },
    ],
  },
];
const PLAYER = {
  width: 38,
  height: 54,
  slideHeight: 28,
  x: 90,
  y: 0,
  velocityY: 0,
  grounded: true,
  jumpsUsed: 0,
  sliding: false,
  platform: null,
};
const PHYSICS = {
  gravity: 1900,
  jumpVelocity: -680,
};

let width = 0;
let height = 0;
let groundY = 0;
let state = GAME_STATES.LOADING;
let score = 0;
let bestScore = 0;
let coinsCollected = 0;
let speed = LEVELS[0].speed;
let spawnTimer = 0;
let coinSpawnTimer = 0;
let lastFrameTime = 0;
let elapsed = 0;
let distance = 0;
let phaseIndex = 0;
let phaseBanner = "";
let phaseBannerTimer = 0;
let survivalMistakesRemaining = SURVIVAL_MAX_MISTAKES;
let survivalInvulnerability = 0;
let boss = null;
let obstacles = [];
let coins = [];
let gaps = [];
let gapSpawnTimer = 0;
let slideHeld = false;
const phaseSegments = [];

function createCampaignSegments() {
  for (let index = 0; index < TOTAL_PHASES; index += 1) {
    const segment = document.createElement("span");
    segment.className = "campaign-segment";
    segment.setAttribute("aria-hidden", "true");
    campaignTrack.appendChild(segment);
    phaseSegments.push(segment);
  }
}

function getLevelIndex() {
  return Math.min(Math.floor(phaseIndex / PHASES_PER_LEVEL), LEVELS.length - 1);
}

function getPhaseInLevel() {
  if (isBossChallenge()) return PHASES_PER_LEVEL;
  return Math.min((phaseIndex % PHASES_PER_LEVEL) + 1, PHASES_PER_LEVEL);
}

function getCurrentLevel() {
  return LEVELS[getLevelIndex()];
}

function isBeginnerFinalChallenge() {
  return getLevelIndex() === 0 && getPhaseInLevel() === PHASES_PER_LEVEL;
}

function isHighSpeedChallenge() {
  return phaseIndex === CAMPAIGN_PHASES - 1;
}

function isSurvivalChallenge() {
  return isHighSpeedChallenge();
}

function isBossChallenge() {
  return phaseIndex === CAMPAIGN_PHASES;
}

function getCurrentPhaseDistance() {
  return isSurvivalChallenge() ? SURVIVAL_PHASE_DISTANCE : PHASE_DISTANCE;
}

function isTrapZone() {
  return getLevelIndex() === 2 && getPhaseInLevel() === PHASES_PER_LEVEL;
}

function isDarkModeChallenge() {
  return getLevelIndex() === 1 && getPhaseInLevel() === PHASES_PER_LEVEL;
}

function isExtremeFinalChallenge() {
  return isTrapZone();
}

function hasLimitedVisibility() {
  return isDarkModeChallenge() || isExtremeFinalChallenge();
}

function getPhaseSettings() {
  const level = getCurrentLevel();
  const phaseProgress = (getPhaseInLevel() - 1) / (PHASES_PER_LEVEL - 1);
  const spawnFrequencyBoost = isHighSpeedChallenge()
    ? 0.55
    : isBeginnerFinalChallenge()
      ? 0.9
      : isExtremeFinalChallenge()
        ? 0.68
        : isDarkModeChallenge() ? 0.9 : 1;
  return {
    ...level,
    spawnMin: (level.spawnMin - phaseProgress * level.spawnReduction) * spawnFrequencyBoost,
    spawnMax: (level.spawnMax - phaseProgress * level.spawnReduction) * spawnFrequencyBoost,
    heightMax: level.heightMax + phaseProgress * level.heightGrowth,
  };
}

function updateCampaignDisplay() {
  const displayIndex = Math.min(phaseIndex, TOTAL_PHASES - 1);
  const isBossFinal = displayIndex === CAMPAIGN_PHASES;
  const displayLevel = isBossFinal
    ? LEVELS.length - 1
    : Math.floor(displayIndex / PHASES_PER_LEVEL);
  const displayPhase = isBossFinal
    ? PHASES_PER_LEVEL
    : (displayIndex % PHASES_PER_LEVEL) + 1;
  const isSurvivalFinal = displayLevel === LEVELS.length - 1 &&
    displayPhase === PHASES_PER_LEVEL &&
    displayIndex === CAMPAIGN_PHASES - 1;
  const phaseDistance = isSurvivalFinal ? SURVIVAL_PHASE_DISTANCE : PHASE_DISTANCE;
  const progressInPhase = phaseIndex >= TOTAL_PHASES
    ? 1
    : isBossFinal
      ? boss ? 1 - boss.health / boss.maxHealth : 0
      : Math.max(0, Math.min(1, (distance - phaseIndex * PHASE_DISTANCE) / phaseDistance));
  const totalProgress = phaseIndex >= TOTAL_PHASES
    ? TOTAL_PHASES * 100
    : phaseIndex * 100 + Math.floor(progressInPhase * 100);
  const isHighSpeedFinal = displayLevel === LEVELS.length - 1 &&
    displayPhase === PHASES_PER_LEVEL &&
    displayIndex === CAMPAIGN_PHASES - 1;
  const isExtremeFinal = displayLevel === 2 && displayPhase === PHASES_PER_LEVEL;
  const isDarkModeFinal = displayLevel === 1 && displayPhase === PHASES_PER_LEVEL;

  campaignLevel.textContent = `LEVEL ${displayLevel + 1} · ${LEVELS[displayLevel].name}`;
  const isFinalChallenge = displayLevel === 0 && displayPhase === PHASES_PER_LEVEL;
  campaignPhase.textContent = isFinalChallenge
    ? "COMBO JUMP · UNLOCK LEVEL 2"
    : isBossFinal
      ? "FINAL BOSS · DODGE TO STRIKE"
      : isHighSpeedFinal
      ? "SURVIVAL · INSANE SPEED"
      : isExtremeFinal
        ? "ULTIMATE TRAP · DOUBLE DANGER"
        : isDarkModeFinal
          ? "DARK MODE CHALLENGE"
          : `PHASE ${displayPhase} OF ${PHASES_PER_LEVEL}`;
  campaignCount.textContent = `${String(Math.min(phaseIndex + 1, TOTAL_PHASES)).padStart(2, "0")} / ${TOTAL_PHASES}`;
  campaignMistakes.hidden = !isSurvivalFinal && !isBossFinal;
  campaignMistakes.textContent =
    `MISTAKES ${survivalMistakesRemaining}/${SURVIVAL_MAX_MISTAKES}`;
  campaignMistakes.setAttribute(
    "aria-label",
    `${survivalMistakesRemaining} of ${SURVIVAL_MAX_MISTAKES} Survival Challenge mistakes remaining`,
  );
  campaignBoss.hidden = !isBossFinal;
  campaignBoss.textContent = `BOSS ${boss ? boss.health : BOSS_MAX_HEALTH}/${BOSS_MAX_HEALTH}`;
  campaignBoss.setAttribute(
    "aria-label",
    `Final boss health ${boss ? boss.health : BOSS_MAX_HEALTH} of ${BOSS_MAX_HEALTH}`,
  );
  campaignTrack.setAttribute("aria-valuenow", String(totalProgress));
  campaignTrack.setAttribute(
    "aria-valuetext",
    isBossFinal
      ? `Final boss health ${boss ? boss.health : BOSS_MAX_HEALTH} of ${BOSS_MAX_HEALTH}`
      : isFinalChallenge
      ? "Level 1 combo jump challenge; complete it to unlock level 2"
      : isHighSpeedFinal
        ? `Level 4 Survival Challenge, ${survivalMistakesRemaining} mistakes remaining`
        : isExtremeFinal
          ? "Level 3 double-danger challenge; complete it to unlock level 4"
          : isDarkModeFinal
            ? "Level 2 dark mode challenge"
            : `Level ${displayLevel + 1}, phase ${displayPhase} of ${PHASES_PER_LEVEL}`,
  );

  phaseSegments.forEach((segment, index) => {
    segment.classList.toggle("is-complete", index < phaseIndex);
    segment.classList.toggle("is-current", index === phaseIndex && phaseIndex < TOTAL_PHASES);
    segment.style.setProperty(
      "--phase-fill",
      index < phaseIndex ? "100%" : index === phaseIndex ? `${progressInPhase * 100}%` : "0%",
    );
  });
}

function resizeCanvas() {
  const bounds = canvasWrap.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const previousGroundY = groundY;

  width = bounds.width;
  height = bounds.height;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  groundY = height * 0.79;
  PLAYER.x = Math.max(52, width * 0.13);
  if (PLAYER.grounded) {
    const surfaceY = PLAYER.platform ? getPlatformY(PLAYER.platform) : groundY;
    PLAYER.y = surfaceY - (PLAYER.sliding ? PLAYER.slideHeight : PLAYER.height);
  } else {
    PLAYER.y += groundY - previousGroundY;
  }
  obstacles.forEach((obstacle) => {
    obstacle.baseY = obstacle.type === "barrier"
      ? groundY - PLAYER.height - 5
      : groundY - obstacle.height;
    obstacle.y = getObstacleY(obstacle);
  });
  coins.forEach((coin) => {
    coin.y += groundY - previousGroundY;
  });
  draw();
}

function drawBackground() {
  const level = getCurrentLevel();
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, level.skyTop);
  sky.addColorStop(1, level.skyBottom);
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);

  for (let index = 0; index < 36; index += 1) {
    const starX = (index * 137 + 41) % width;
    const starY = (index * 67 + 29) % Math.max(1, groundY * 0.76);
    const twinkle = 0.28 + Math.sin(elapsed * 2 + index) * 0.13;
    context.fillStyle = `rgba(194, 215, 255, ${twinkle})`;
    context.fillRect(starX, starY, index % 4 === 0 ? 2 : 1, index % 4 === 0 ? 2 : 1);
  }

  const glow = context.createRadialGradient(
    width * 0.72,
    groundY,
    8,
    width * 0.72,
    groundY,
    width * 0.55,
  );
  glow.addColorStop(0, "rgba(90, 118, 255, 0.2)");
  glow.addColorStop(1, "rgba(90, 118, 255, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
}

function drawGround() {
  const level = getCurrentLevel();
  context.fillStyle = level.ground;
  context.fillRect(0, groundY, width, height - groundY);

  context.strokeStyle = "rgba(116, 179, 255, 0.28)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(0, groundY + 0.5);
  context.lineTo(width, groundY + 0.5);
  context.stroke();

  const gridOffset = (distance * 0.75) % 46;
  context.strokeStyle = "rgba(141, 168, 255, 0.14)";
  context.beginPath();
  for (let x = -gridOffset; x < width; x += 46) {
    context.moveTo(x, groundY);
    context.lineTo(x - 32, height);
  }
  for (let y = groundY + 22; y < height; y += 22) {
    context.moveTo(0, y);
    context.lineTo(width, y);
  }
  context.stroke();

  gaps.forEach((gap) => {
    const opening = context.createLinearGradient(0, groundY, 0, height);
    opening.addColorStop(0, level.skyBottom);
    opening.addColorStop(1, "#050a18");
    context.fillStyle = opening;
    context.fillRect(gap.x, groundY, gap.width, height - groundY);
    context.fillStyle = "rgba(102, 228, 255, 0.35)";
    context.fillRect(gap.x - 1, groundY, 2, 12);
    context.fillRect(gap.x + gap.width - 1, groundY, 2, 12);
  });
}

function roundedRect(x, y, rectWidth, rectHeight, radius) {
  context.beginPath();
  context.roundRect(x, y, rectWidth, rectHeight, radius);
}

function drawPlayer() {
  if (
    isSurvivalChallenge() &&
    survivalInvulnerability > 0 &&
    Math.floor(elapsed * 12) % 2 === 0
  ) {
    return;
  }
  const bounce = PLAYER.grounded ? Math.sin(elapsed * 15) * 1.5 : 0;
  const x = PLAYER.x;
  const y = PLAYER.y + bounce;

  context.fillStyle = "rgba(38, 156, 255, 0.28)";
  context.beginPath();
  context.ellipse(x + PLAYER.width / 2, groundY + 2, PLAYER.width * 0.8, 5, 0, 0, Math.PI * 2);
  context.fill();

  if (PLAYER.sliding) {
    context.fillStyle = "#3979ed";
    roundedRect(x + 2, y + 9, 34, 17, 8);
    context.fill();
    context.fillStyle = "#b7f5ff";
    roundedRect(x + 22, y + 2, 16, 16, 7);
    context.fill();
    context.fillStyle = "#20558d";
    roundedRect(x + 26, y + 7, 11, 5, 2);
    context.fill();
    context.fillStyle = "#79efff";
    context.fillRect(x + 29, y + 8, 2, 2);
    return;
  }

  context.fillStyle = "#3979ed";
  context.fillRect(x + 7, y + 34, 10, 20);
  context.fillRect(x + 23, y + 34, 10, 20);
  context.fillStyle = "#8cecff";
  context.fillRect(x + 5, y + 50, 13, 5);
  context.fillRect(x + 21, y + 50, 13, 5);

  context.shadowColor = "rgba(67, 180, 255, 0.55)";
  context.shadowBlur = 18;
  context.fillStyle = "#4daaff";
  roundedRect(x + 3, y + 16, 32, 27, 8);
  context.fill();
  context.shadowBlur = 0;

  context.fillStyle = "#b7f5ff";
  roundedRect(x + 8, y + 1, 23, 22, 8);
  context.fill();
  context.fillStyle = "#20558d";
  roundedRect(x + 10, y + 8, 19, 6, 3);
  context.fill();
  context.fillStyle = "#79efff";
  context.fillRect(x + 13, y + 9, 3, 2);
  context.fillRect(x + 23, y + 9, 3, 2);

  context.fillStyle = "#73d7ff";
  context.fillRect(x, y + 22, 6, 16);
  context.fillRect(x + 32, y + 22, 6, 16);
}

function drawObstacle(obstacle) {
  const level = getCurrentLevel();
  if (obstacle.type === "barrier") {
    context.shadowColor = level.obstacle;
    context.shadowBlur = 14;
    context.fillStyle = level.obstacle;
    roundedRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height, 5);
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = level.obstacleHighlight;
    context.lineWidth = 3;
    context.beginPath();
    for (let x = obstacle.x + 12; x < obstacle.x + obstacle.width - 4; x += 22) {
      context.moveTo(x, obstacle.y + obstacle.height - 2);
      context.lineTo(x + 9, obstacle.y + 2);
    }
    context.stroke();
    return;
  }

  const isStone = obstacle.type === "stone";
  context.shadowColor = isStone ? "rgba(195, 211, 235, 0.6)" : level.obstacle;
  context.shadowBlur = 14;
  context.fillStyle = isStone ? "#8797ad" : level.obstacle;
  if (isStone) {
    context.beginPath();
    context.moveTo(obstacle.x + obstacle.width * 0.12, obstacle.y + obstacle.height * 0.72);
    context.quadraticCurveTo(obstacle.x, obstacle.y + obstacle.height * 0.42, obstacle.x + obstacle.width * 0.3, obstacle.y + obstacle.height * 0.2);
    context.lineTo(obstacle.x + obstacle.width * 0.62, obstacle.y + obstacle.height * 0.08);
    context.quadraticCurveTo(obstacle.x + obstacle.width, obstacle.y + obstacle.height * 0.26, obstacle.x + obstacle.width * 0.9, obstacle.y + obstacle.height * 0.7);
    context.lineTo(obstacle.x + obstacle.width * 0.72, obstacle.y + obstacle.height * 0.92);
    context.lineTo(obstacle.x + obstacle.width * 0.28, obstacle.y + obstacle.height * 0.88);
    context.closePath();
  } else {
    roundedRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height, 4);
  }
  context.fill();
  context.shadowBlur = 0;

  if (isStone) {
    context.fillStyle = "#c5d0df";
    context.beginPath();
    context.ellipse(
      obstacle.x + obstacle.width * 0.43,
      obstacle.y + obstacle.height * 0.37,
      obstacle.width * 0.16,
      obstacle.height * 0.11,
      -0.4,
      0,
      Math.PI * 2,
    );
    context.fill();
  } else {
    context.strokeStyle = "rgba(255, 255, 255, 0.62)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(obstacle.x + 5, obstacle.y + 5);
    context.lineTo(obstacle.x + obstacle.width - 5, obstacle.y + obstacle.height - 5);
    context.moveTo(obstacle.x + obstacle.width - 5, obstacle.y + 5);
    context.lineTo(obstacle.x + 5, obstacle.y + obstacle.height - 5);
    context.stroke();
  }
}

function getObstacleY(obstacle) {
  const movement = Math.sin(elapsed * obstacle.motionSpeed + obstacle.motionPhase);
  return obstacle.motionStyle === "lift"
    ? obstacle.baseY - (movement + 1) * obstacle.motionAmplitude
    : obstacle.baseY + movement * obstacle.motionAmplitude;
}

function getPlatformY(gap) {
  return groundY - 18 + Math.sin(elapsed * gap.platformSpeed + gap.phase) *
    gap.platformAmplitude;
}

function getPlatformX(gap) {
  return gap.x + gap.platformOffset +
    Math.sin(elapsed * 2.1 + gap.phase) * gap.platformDrift;
}

function isPlatformVisible(gap) {
  return !gap.disappearing || gap.platformVisible;
}

function drawMovingPlatform(gap) {
  if (!isPlatformVisible(gap)) return;
  const platformX = getPlatformX(gap);
  const platformY = getPlatformY(gap);
  const warningAlpha = gap.disappearing && gap.platformTimer < 0.65
    ? 0.55 + Math.sin(elapsed * 18) * 0.45
    : 1;
  context.save();
  context.globalAlpha = warningAlpha;
  context.shadowColor = "#66e4ff";
  context.shadowBlur = 12;
  context.fillStyle = "#3979ed";
  roundedRect(platformX, platformY, gap.platformWidth, 10, 4);
  context.fill();
  context.shadowBlur = 0;
  context.fillStyle = "#a9f3ff";
  context.fillRect(platformX + 6, platformY + 2, gap.platformWidth - 12, 2);
  context.restore();
}

function drawCoin(coin) {
  context.shadowColor = "rgba(255, 197, 78, 0.75)";
  context.shadowBlur = 12;
  context.fillStyle = "#ffc857";
  context.beginPath();
  context.arc(coin.x, coin.y, coin.radius, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;

  context.strokeStyle = "#fff0a8";
  context.lineWidth = 2;
  context.beginPath();
  context.ellipse(coin.x, coin.y, coin.radius * 0.38, coin.radius * 0.72, 0, 0, Math.PI * 2);
  context.stroke();
}

function drawBoss() {
  if (!boss) return;
  const flash = boss.vulnerableTimer > 0;
  context.save();
  context.translate(boss.x, boss.y);
  context.shadowColor = flash ? "#fff0a8" : "#ff365f";
  context.shadowBlur = flash ? 28 : 20;
  context.fillStyle = flash ? "#ffd27a" : "#9f204b";
  context.beginPath();
  context.ellipse(52, 72, 53, 65, 0, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;

  context.fillStyle = flash ? "#fff0a8" : "#e83c67";
  context.beginPath();
  context.moveTo(14, 30);
  context.lineTo(1, 0);
  context.lineTo(33, 18);
  context.closePath();
  context.moveTo(88, 30);
  context.lineTo(103, 0);
  context.lineTo(72, 18);
  context.closePath();
  context.fill();

  context.fillStyle = "#fff0a8";
  context.beginPath();
  context.ellipse(34, 57, 8, 12, 0, 0, Math.PI * 2);
  context.ellipse(70, 57, 8, 12, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#29152e";
  context.fillRect(32, 54, 4, 9);
  context.fillRect(68, 54, 4, 9);
  context.fillStyle = "#ffd7df";
  context.beginPath();
  context.moveTo(39, 91);
  context.lineTo(65, 91);
  context.lineTo(52, 104);
  context.closePath();
  context.fill();
  context.restore();
}

function drawLimitedVisibility() {
  if (!hasLimitedVisibility()) return;
  const centerX = PLAYER.x + PLAYER.width / 2;
  const centerY = groundY - 28;
  const radius = Math.max(220, Math.min(width * 0.57, height * 1.05));
  const darkness = context.createRadialGradient(centerX, centerY, 24, centerX, centerY, radius);
  darkness.addColorStop(0, "rgba(1, 4, 12, 0)");
  darkness.addColorStop(0.35, "rgba(1, 4, 12, 0.12)");
  darkness.addColorStop(0.72, "rgba(1, 4, 12, 0.82)");
  darkness.addColorStop(1, "rgba(1, 4, 12, 0.97)");
  context.fillStyle = darkness;
  context.fillRect(0, 0, width, height);
}

function drawPhaseBanner() {
  if (phaseBannerTimer <= 0) return;
  const alpha = Math.min(1, phaseBannerTimer * 2);
  context.save();
  context.globalAlpha = alpha;
  context.fillStyle = "rgba(5, 15, 34, 0.66)";
  roundedRect(width * 0.5 - 130, 24, 260, 38, 7);
  context.fill();
  context.fillStyle = "#dff9ff";
  context.font = "600 12px Consolas, monospace";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(phaseBanner, width / 2, 43);
  context.restore();
}

function draw() {
  if (!width || !height) return;
  context.clearRect(0, 0, width, height);
  drawBackground();
  drawGround();
  gaps.forEach(drawMovingPlatform);
  drawBoss();
  obstacles.forEach(drawObstacle);
  coins.forEach(drawCoin);
  drawLimitedVisibility();
  drawPlayer();
  drawPhaseBanner();
}

function setScore(nextScore) {
  score = nextScore;
  scoreElement.textContent = String(score).padStart(5, "0");
}

function setCoinCount(nextCount) {
  coinsCollected = nextCount;
  coinCountElement.textContent = String(coinsCollected).padStart(3, "0");
}

function setState(nextState) {
  state = nextState;
  const statusLabels = {
    [GAME_STATES.LOADING]: "LOADING GAME",
    [GAME_STATES.READY]: "READY WHEN YOU ARE",
    [GAME_STATES.RUNNING]: isBossChallenge()
      ? "FINAL BOSS"
      : `LEVEL ${getLevelIndex() + 1} · PHASE ${getPhaseInLevel()} / ${PHASES_PER_LEVEL}`,
    [GAME_STATES.OVER]: "RUN COMPLETE",
    [GAME_STATES.COMPLETE]: "CAMPAIGN CLEARED",
  };
  gameStatus.textContent = statusLabels[nextState];
}

function showOverlay(kicker, title, copy, actionLabel) {
  overlayKicker.textContent = kicker;
  overlayTitle.textContent = title;
  overlayCopy.textContent = copy;
  loadingIndicator.hidden = true;
  startButton.hidden = false;
  buttonLabel.textContent = actionLabel;
  overlay.classList.remove("is-hidden");
}

function applyPhaseDifficulty() {
  const level = getCurrentLevel();
  speed = level.speed + (getPhaseInLevel() - 1) * level.phaseSpeed;
  if (isBeginnerFinalChallenge()) speed += 24;
  if (isExtremeFinalChallenge()) speed *= 1.2;
  if (isHighSpeedChallenge()) speed *= 1.65;
}

function startRun() {
  if (
    state !== GAME_STATES.READY &&
    state !== GAME_STATES.OVER &&
    state !== GAME_STATES.COMPLETE
  ) {
    return;
  }

  phaseIndex = 0;
  setScore(0);
  distance = 0;
  elapsed = 0;
  survivalMistakesRemaining = SURVIVAL_MAX_MISTAKES;
  survivalInvulnerability = 0;
  phaseBanner = "LEVEL 1 · PHASE 1";
  phaseBannerTimer = 1.8;
  obstacles = [];
  coins = [];
  gaps = [];
  gapSpawnTimer = 3.8;
  coinSpawnTimer = 1.2;
  setCoinCount(0);
  PLAYER.y = groundY - PLAYER.height;
  PLAYER.velocityY = 0;
  PLAYER.grounded = true;
  PLAYER.jumpsUsed = 0;
  PLAYER.sliding = false;
  PLAYER.platform = null;
  slideHeld = false;
  applyPhaseDifficulty();
  spawnTimer = getPhaseSettings().spawnMin;
  updateCampaignDisplay();
  setState(GAME_STATES.RUNNING);
  overlay.classList.add("is-hidden");
  lastFrameTime = performance.now();
}

function jump() {
  if (state !== GAME_STATES.RUNNING || PLAYER.jumpsUsed >= 2) return;
  if (PLAYER.grounded) {
    const surfaceY = PLAYER.platform ? getPlatformY(PLAYER.platform) : groundY;
    PLAYER.y = surfaceY - PLAYER.height;
  }
  PLAYER.velocityY = PHYSICS.jumpVelocity;
  PLAYER.grounded = false;
  PLAYER.jumpsUsed += 1;
  PLAYER.sliding = false;
  PLAYER.platform = null;
  slideHeld = false;
}

function addObstacle() {
  const level = getPhaseSettings();
  const isJumpChallenge = isBeginnerFinalChallenge();
  const isTrap = isTrapZone();
  const isExtreme = isExtremeFinalChallenge();
  const isDarkMode = hasLimitedVisibility();
  const barrierChance = isJumpChallenge ? 0 : isTrap ? 0.38 : 0.18;
  let obstacleCount = 1;
  if (isExtreme) {
    obstacleCount = 2;
  } else if (isJumpChallenge && Math.random() < 0.65) {
    obstacleCount = 2;
  } else if (isHighSpeedChallenge()) {
    obstacleCount = Math.random() < 0.25 ? 3 : 2;
  }
  const extremePattern = isExtreme
    ? Math.random() < 0.5 ? ["barrier", "box"] : ["stone", "barrier"]
    : null;
  if (extremePattern && Math.random() < 0.5) extremePattern.reverse();
  const highSpeedPattern = isHighSpeedChallenge()
    ? obstacleCount === 3
      ? ["box", "stone", "barrier"]
      : Math.random() < 0.5 ? ["box", "barrier"] : ["stone", "barrier"]
    : null;
  if (highSpeedPattern && Math.random() < 0.5) highSpeedPattern.reverse();
  const largeObstacleCandidates = [];
  if (extremePattern) {
    extremePattern.forEach((type, index) => {
      if (type !== "barrier") largeObstacleCandidates.push(index);
    });
  }
  const largeObstacleIndex = isExtreme
    ? Math.random() < 0.65
      ? largeObstacleCandidates[Math.floor(Math.random() * largeObstacleCandidates.length)]
      : -1
    : isJumpChallenge && obstacleCount > 1
      ? Math.floor(Math.random() * obstacleCount)
      : -1;
  let nextObstacleX = width;
  for (let index = 0; index < obstacleCount; index += 1) {
    const typeRoll = Math.random();
    const isLargeJumpObstacle = index === largeObstacleIndex;
    const type = extremePattern
      ? extremePattern[index]
      : highSpeedPattern
        ? highSpeedPattern[index]
        : isLargeJumpObstacle
          ? typeRoll < 0.5 ? "box" : "stone"
          : typeRoll < barrierChance
            ? "barrier"
            : typeRoll < barrierChance + (1 - barrierChance) / 2 ? "box" : "stone";
    const obstacleHeight = type === "barrier"
      ? 16
      : isLargeJumpObstacle
        ? (isExtreme ? 145 : 132) + Math.random() * (isExtreme ? 10 : 12)
        : isJumpChallenge
          ? 24 + Math.random() * 12
          : level.heightMin + Math.random() * (level.heightMax - level.heightMin);
    const obstacleWidth = type === "barrier"
      ? 70 + Math.random() * 25
      : isLargeJumpObstacle
        ? 32 + Math.random() * 10
        : level.widthMin + Math.random() * (level.widthMax - level.widthMin);
    const obstacleX = nextObstacleX + obstacleWidth;
    const baseY = type === "barrier" ? groundY - PLAYER.height - 5 : groundY - obstacleHeight;
    const isMovingBarrier = isTrap && type === "barrier";
    const motionAmplitude = isDarkMode
      ? type === "barrier" ? 12 : 8
      : isMovingBarrier ? 12 : 0;
    const obstacleSpeedFactor = isExtreme
      ? 1.12 + Math.random() * 0.16
      : isHighSpeedChallenge()
        ? 1.12 + Math.random() * 0.16
        : isBeginnerFinalChallenge()
          ? 0.78
          : Math.random() < 0.5 ? 0.78 : 1;
    obstacles.push({
      x: obstacleX,
      y: baseY,
      baseY,
      width: obstacleWidth,
      height: obstacleHeight,
      type,
      motionAmplitude,
      motionSpeed: motionAmplitude ? 2 + Math.random() * 0.8 : 0,
      motionPhase: Math.random() * Math.PI * 2,
      motionStyle: isDarkMode ? "lift" : "swing",
      speedFactor: obstacleSpeedFactor,
    });
    const groupGap = isHighSpeedChallenge()
      ? 84 + Math.random() * 32
      : isExtreme
        ? 90 + Math.random() * 36
        : isJumpChallenge || isTrap ? 34 + Math.random() * 18 : 0;
    nextObstacleX = obstacleX + obstacleWidth + groupGap;
  }
  spawnTimer = level.spawnMin + Math.random() * (level.spawnMax - level.spawnMin);
}

function addCoins() {
  const radius = 9;
  const coinY = groundY - (64 + Math.random() * 18);
  for (let index = 0; index < 3; index += 1) {
    coins.push({
      x: width + radius + index * 32,
      y: coinY,
      radius,
    });
  }
  coinSpawnTimer = isBeginnerFinalChallenge()
    ? 1.5 + Math.random() * 0.7
    : 2 + Math.random() * 1.1;
}

function addGap() {
  const isDarkMode = hasLimitedVisibility();
  const isExtreme = isExtremeFinalChallenge();
  const isSurvival = isSurvivalChallenge();
  const gapWidth = isDarkMode
    ? isExtreme ? 150 + Math.random() * 32 : 132 + Math.random() * 36
    : isSurvival ? 168 + Math.random() * 34 : 112 + Math.random() * 42;
  const platformWidth = isDarkMode
    ? isExtreme ? 40 + Math.random() * 8 : 42 + Math.random() * 12
    : isSurvival ? 76 + Math.random() * 16 : 64 + Math.random() * 20;
  const disappearing = isTrapZone();
  gaps.push({
    x: width + gapWidth,
    width: gapWidth,
    platformWidth,
    platformOffset: (gapWidth - platformWidth) / 2,
    phase: Math.random() * Math.PI * 2,
    disappearing,
    platformVisible: true,
    platformAmplitude: isSurvival ? 15 : 6,
    platformSpeed: isSurvival ? 2.6 : 1.7,
    platformDrift: isSurvival ? 18 : 0,
    platformTimer: disappearing
      ? isExtreme ? 1.35 + Math.random() * 0.65 : 1.8 + Math.random() * 0.8
      : 0,
  });
  gapSpawnTimer = disappearing
    ? isExtreme ? 3.2 + Math.random() * 1.2 : 3.8 + Math.random() * 1.5
    : isSurvival
      ? 2.6 + Math.random() * 0.9
      : isDarkMode ? 4.1 + Math.random() * 1.5 : 4.8 + Math.random() * 1.8;
}

function isPlayerOverPlatform(gap) {
  if (!isPlatformVisible(gap)) return false;
  const platformX = getPlatformX(gap);
  return PLAYER.x + PLAYER.width > platformX &&
    PLAYER.x < platformX + gap.platformWidth;
}

function hasGroundUnderPlayer() {
  const playerCenter = PLAYER.x + PLAYER.width / 2;
  return !gaps.some((gap) => playerCenter > gap.x && playerCenter < gap.x + gap.width);
}

function intersectsSwept(
  player,
  obstacle,
  previousObstacleX,
  previousObstacleY,
  previousPlayerY,
  previousPlayerHeight,
) {
  const insetX = 7;
  const insetY = 5;
  const playerHeight = player.sliding ? player.slideHeight : player.height;
  const obstacleLeft = Math.min(previousObstacleX, obstacle.x);
  const obstacleRight = Math.max(
    previousObstacleX + obstacle.width,
    obstacle.x + obstacle.width,
  );
  const obstacleTop = Math.min(previousObstacleY, obstacle.y);
  const obstacleBottom = Math.max(
    previousObstacleY + obstacle.height,
    obstacle.y + obstacle.height,
  );
  return (
    player.x + insetX < obstacleRight &&
    player.x + player.width - insetX > obstacleLeft &&
    Math.min(previousPlayerY, player.y) + insetY < obstacleBottom &&
    Math.max(previousPlayerY + previousPlayerHeight, player.y + playerHeight) > obstacleTop
  );
}

function intersectsCoin(player, coin) {
  return (
    player.x < coin.x + coin.radius &&
    player.x + player.width > coin.x - coin.radius &&
    player.y < coin.y + coin.radius &&
    player.y + player.height > coin.y - coin.radius
  );
}

function updateBestScore() {
  bestScore = Math.max(bestScore, score);
  bestScoreElement.textContent = String(bestScore).padStart(5, "0");
}

function endRun() {
  if (state !== GAME_STATES.RUNNING) return;
  setState(GAME_STATES.OVER);
  updateBestScore();
  const levelNumber = getLevelIndex() + 1;
  const phaseNumber = getPhaseInLevel();
  const endCopy = isSurvivalChallenge()
    ? `You used all ${SURVIVAL_MAX_MISTAKES} mistakes in the Survival Challenge. Score ${score} · Coins ${coinsCollected}. Try again.`
    : `Score ${score} · Coins ${coinsCollected}. You reached phase ${phaseNumber} of level ${levelNumber}. Give it another run.`;
  showOverlay(
    `LEVEL ${levelNumber} · PHASE ${phaseNumber} OF ${PHASES_PER_LEVEL}`,
    "Echo lost.",
    endCopy,
    "TRY AGAIN",
  );
}

function restoreAfterSurvivalMistake() {
  PLAYER.y = groundY - PLAYER.height;
  PLAYER.velocityY = 0;
  PLAYER.grounded = true;
  PLAYER.jumpsUsed = 0;
  PLAYER.sliding = false;
  PLAYER.platform = null;
  slideHeld = false;
  obstacles = obstacles.filter((obstacle) =>
    obstacle.x > PLAYER.x + PLAYER.width + 180
  );
  gaps = gaps.filter((gap) => gap.x > PLAYER.x + PLAYER.width + 180);
  survivalInvulnerability = 1.25;
}

function takeMistake() {
  if (!isSurvivalChallenge()) {
    endRun();
    return;
  }

  survivalMistakesRemaining = Math.max(0, survivalMistakesRemaining - 1);
  updateCampaignDisplay();
  if (survivalMistakesRemaining === 0) {
    endRun();
    return;
  }

  phaseBanner = `MISTAKE · ${survivalMistakesRemaining} LEFT`;
  phaseBannerTimer = 1.3;
  restoreAfterSurvivalMistake();
}

function finishCampaign() {
  setState(GAME_STATES.COMPLETE);
  updateBestScore();
  showOverlay(
    "CAMPAIGN COMPLETE",
    "Echo mastered.",
    `You cleared all ${TOTAL_PHASES} phases, scored ${score}, and collected ${coinsCollected} coins.`,
    "PLAY AGAIN",
  );
}

function advancePhase() {
  phaseIndex += 1;
  if (phaseIndex >= TOTAL_PHASES) {
    updateCampaignDisplay();
    finishCampaign();
    return false;
  }

  applyPhaseDifficulty();
  const levelNumber = getLevelIndex() + 1;
  const phaseNumber = getPhaseInLevel();
  phaseBanner = phaseIndex === PHASES_PER_LEVEL
    ? "LEVEL 2 UNLOCKED!"
    : phaseIndex === PHASES_PER_LEVEL * 3
      ? "LEVEL 4 UNLOCKED!"
      : isHighSpeedChallenge()
        ? "SURVIVAL · INSANE SPEED"
        : isExtremeFinalChallenge()
          ? "DOUBLE DANGER · JUMP + SLIDE"
          : isDarkModeChallenge()
            ? "DARK MODE CHALLENGE"
            : isBeginnerFinalChallenge()
              ? "COMBO JUMP · NORMAL + DOUBLE"
              : `LEVEL ${levelNumber} · PHASE ${phaseNumber}`;
  phaseBannerTimer = 1.8;
  spawnTimer = getPhaseSettings().spawnMin;
  if (isTrapZone()) gapSpawnTimer = Math.min(gapSpawnTimer, 1.8);
  updateCampaignDisplay();
  setState(GAME_STATES.RUNNING);
  return true;
}

function update(delta) {
  const previousPlayerY = PLAYER.y;
  const previousPlayerHeight = PLAYER.sliding ? PLAYER.slideHeight : PLAYER.height;
  elapsed += delta;
  phaseBannerTimer = Math.max(0, phaseBannerTimer - delta);
  survivalInvulnerability = Math.max(0, survivalInvulnerability - delta);
  distance += speed * delta;
  score = Math.floor(distance / 10);
  scoreElement.textContent = String(score).padStart(5, "0");

  const level = getCurrentLevel();
  speed += level.ramp * (isSurvivalChallenge() ? 2 : 1) * delta;

  gapSpawnTimer -= delta;
  if (gapSpawnTimer <= 0) addGap();
  gaps.forEach((gap) => {
    gap.x -= speed * delta;
    if (gap.disappearing) {
      gap.platformTimer -= delta;
      if (gap.platformTimer <= 0) {
        gap.platformVisible = !gap.platformVisible;
        gap.platformTimer = gap.platformVisible
          ? isExtremeFinalChallenge()
            ? 1.35 + Math.random() * 0.65
            : 1.8 + Math.random() * 0.8
          : isExtremeFinalChallenge()
            ? 0.65 + Math.random() * 0.45
            : 0.8 + Math.random() * 0.5;
      }
    }
  });

  PLAYER.sliding = slideHeld && PLAYER.grounded;
  if (!PLAYER.grounded) {
    const previousBottom = PLAYER.y + PLAYER.height;
    PLAYER.velocityY += PHYSICS.gravity * delta;
    PLAYER.y += PLAYER.velocityY * delta;
    const playerBottom = PLAYER.y + PLAYER.height;

    for (const gap of gaps) {
      const platformY = getPlatformY(gap);
      if (
        PLAYER.velocityY >= 0 &&
        previousBottom <= platformY &&
        playerBottom >= platformY &&
        isPlayerOverPlatform(gap)
      ) {
        PLAYER.y = platformY - PLAYER.height;
        PLAYER.velocityY = 0;
        PLAYER.grounded = true;
        PLAYER.platform = gap;
        PLAYER.jumpsUsed = 0;
        break;
      }
    }

    if (!PLAYER.grounded && playerBottom >= groundY && hasGroundUnderPlayer()) {
      PLAYER.y = groundY - PLAYER.height;
      PLAYER.velocityY = 0;
      PLAYER.grounded = true;
      PLAYER.platform = null;
      PLAYER.jumpsUsed = 0;
    }

    if (!PLAYER.grounded && playerBottom >= groundY && !hasGroundUnderPlayer()) {
      if (isSurvivalChallenge() && survivalInvulnerability > 0) {
        restoreAfterSurvivalMistake();
      } else {
        takeMistake();
      }
      return;
    }
  } else if (PLAYER.platform) {
    if (isPlayerOverPlatform(PLAYER.platform)) {
      PLAYER.y = getPlatformY(PLAYER.platform) -
        (PLAYER.sliding ? PLAYER.slideHeight : PLAYER.height);
    } else {
      PLAYER.grounded = false;
      PLAYER.platform = null;
      PLAYER.velocityY = 0;
    }
  } else if (!hasGroundUnderPlayer()) {
    PLAYER.grounded = false;
    PLAYER.velocityY = 0;
  }

  PLAYER.sliding = slideHeld && PLAYER.grounded;
  if (PLAYER.grounded) {
    const surfaceY = PLAYER.platform ? getPlatformY(PLAYER.platform) : groundY;
    PLAYER.y = surfaceY - (PLAYER.sliding ? PLAYER.slideHeight : PLAYER.height);
  }

  spawnTimer -= delta;
  if (spawnTimer <= 0) addObstacle();

  coinSpawnTimer -= delta;
  if (coinSpawnTimer <= 0) addCoins();
  for (const coin of coins) {
    coin.x -= speed * delta;
    if (intersectsCoin(PLAYER, coin)) {
      setCoinCount(coinsCollected + 1);
      coin.collected = true;
    }
  }
  coins = coins.filter((coin) => !coin.collected && coin.x + coin.radius > 0);

  for (const obstacle of obstacles) {
    const previousObstacleX = obstacle.x;
    const previousObstacleY = obstacle.y;
    obstacle.x -= speed * obstacle.speedFactor * delta;
    obstacle.y = getObstacleY(obstacle);
    if (survivalInvulnerability <= 0 && intersectsSwept(
      PLAYER,
      obstacle,
      previousObstacleX,
      previousObstacleY,
      previousPlayerY,
      previousPlayerHeight,
    )) {
      takeMistake();
      return;
    }
  }
  obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width > 0);
  gaps = gaps.filter((gap) => gap.x + gap.width > 0);

  while (distance >= phaseIndex * PHASE_DISTANCE + getCurrentPhaseDistance()) {
    if (!advancePhase()) return;
  }

  updateCampaignDisplay();
}

function frame(timestamp) {
  if (state === GAME_STATES.RUNNING) {
    const delta = Math.min((timestamp - lastFrameTime) / 1000, 0.035);
    lastFrameTime = timestamp;
    update(delta);
  }
  draw();
  window.requestAnimationFrame(frame);
}

function finishLoading() {
  setState(GAME_STATES.READY);
  overlayKicker.textContent = "SYSTEM ONLINE · 4 LEVELS";
  overlayTitle.textContent = "Ready to run?";
  overlayCopy.textContent = "Jump or double-jump with Space, ↑, or W to cross gaps. Use a single jump for small obstacles and a midair double jump for taller combos. Moving platforms can help. In the Ultimate Trap Zone, quick pairs combine jump hazards with moving overhead barriers; jump or double-jump, then slide at the right moment. Platforms are narrow and disappear. In Dark Mode, visibility is limited. Clear the Level 3 finale to unlock Level 4, then survive the long Survival Challenge with rising speed, rapid mixed obstacles, moving platforms, and two mistakes allowed. Hold ↓ to slide under barriers. Collect coins; tap JUMP or hold SLIDE on touch screens.";
  loadingIndicator.hidden = true;
  startButton.hidden = false;
}

startButton.addEventListener("click", startRun);
jumpButton.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  jump();
});
slideButton.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  slideHeld = true;
});
document.addEventListener("pointerup", () => {
  slideHeld = false;
});
document.addEventListener("pointercancel", () => {
  slideHeld = false;
});
canvas.addEventListener("pointerdown", () => {
  if (state === GAME_STATES.RUNNING) jump();
});
document.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === "arrowdown") {
    event.preventDefault();
    slideHeld = true;
    return;
  }
  if (key === " " || key === "arrowup" || key === "w") {
    event.preventDefault();
    if (state === GAME_STATES.RUNNING) jump();
    else if (
      state === GAME_STATES.READY ||
      state === GAME_STATES.OVER ||
      state === GAME_STATES.COMPLETE
    ) {
      startRun();
    }
  }
});
document.addEventListener("keyup", (event) => {
  if (event.key.toLowerCase() === "arrowdown") {
    event.preventDefault();
    slideHeld = false;
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    slideHeld = false;
  } else {
    lastFrameTime = performance.now();
  }
});

createCampaignSegments();
updateCampaignDisplay();

if ("ResizeObserver" in window) {
  new ResizeObserver(resizeCanvas).observe(canvasWrap);
} else {
  window.addEventListener("resize", resizeCanvas);
}

resizeCanvas();
window.requestAnimationFrame(frame);
window.setTimeout(finishLoading, 550);
