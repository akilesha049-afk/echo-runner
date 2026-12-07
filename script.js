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
const scoreElement = document.getElementById("score");
const bestScoreElement = document.getElementById("best-score");
const gameStatus = document.getElementById("game-status");

const GAME_STATES = {
  LOADING: "loading",
  READY: "ready",
  RUNNING: "running",
  OVER: "over",
};

const PLAYER = {
  width: 38,
  height: 54,
  x: 90,
  y: 0,
  velocityY: 0,
  grounded: true,
};

const physics = {
  gravity: 1900,
  jumpVelocity: -680,
};

let width = 0;
let height = 0;
let groundY = 0;
let state = GAME_STATES.LOADING;
let score = 0;
let bestScore = 0;
let speed = 330;
let spawnTimer = 0;
let lastFrameTime = 0;
let elapsed = 0;
let distance = 0;
let obstacles = [];

function resizeCanvas() {
  const bounds = canvasWrap.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  width = bounds.width;
  height = bounds.height;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  groundY = height * 0.79;
  PLAYER.x = Math.max(52, width * 0.13);
  if (PLAYER.grounded) PLAYER.y = groundY - PLAYER.height;
  draw();
}

function drawBackground() {
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#0b1c3c");
  sky.addColorStop(1, "#102e58");
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);

  for (let index = 0; index < 36; index += 1) {
    const starX = (index * 137 + 41) % width;
    const starY = (index * 67 + 29) % Math.max(1, groundY * 0.76);
    const twinkle = 0.28 + Math.sin(elapsed * 2 + index) * 0.13;
    context.fillStyle = `rgba(154, 207, 255, ${twinkle})`;
    context.fillRect(starX, starY, index % 4 === 0 ? 2 : 1, index % 4 === 0 ? 2 : 1);
  }

  const glow = context.createRadialGradient(width * 0.72, groundY, 8, width * 0.72, groundY, width * 0.55);
  glow.addColorStop(0, "rgba(36, 118, 205, 0.2)");
  glow.addColorStop(1, "rgba(36, 118, 205, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
}

function drawGround() {
  context.fillStyle = "#0a1831";
  context.fillRect(0, groundY, width, height - groundY);

  context.strokeStyle = "rgba(75, 159, 255, 0.22)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(0, groundY + 0.5);
  context.lineTo(width, groundY + 0.5);
  context.stroke();

  const gridOffset = (distance * 0.75) % 46;
  context.strokeStyle = "rgba(67, 151, 255, 0.12)";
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
}

function drawPlayer() {
  const bounce = PLAYER.grounded ? Math.sin(elapsed * 15) * 1.5 : 0;
  const x = PLAYER.x;
  const y = PLAYER.y + bounce;

  context.fillStyle = "rgba(38, 156, 255, 0.28)";
  context.beginPath();
  context.ellipse(x + PLAYER.width / 2, groundY + 2, PLAYER.width * 0.8, 5, 0, 0, Math.PI * 2);
  context.fill();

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
  context.shadowColor = "rgba(255, 92, 153, 0.35)";
  context.shadowBlur = 14;
  context.fillStyle = "#ff648f";
  roundedRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height, 5);
  context.fill();
  context.shadowBlur = 0;

  context.fillStyle = "#ffc0d1";
  context.fillRect(obstacle.x + 5, obstacle.y + 7, obstacle.width - 10, 3);
  context.fillStyle = "rgba(114, 20, 72, 0.45)";
  context.fillRect(obstacle.x + 6, obstacle.y + obstacle.height - 11, obstacle.width - 12, 4);
}

function roundedRect(x, y, rectWidth, rectHeight, radius) {
  context.beginPath();
  context.roundRect(x, y, rectWidth, rectHeight, radius);
}

function draw() {
  if (!width || !height) return;
  context.clearRect(0, 0, width, height);
  drawBackground();
  drawGround();
  obstacles.forEach(drawObstacle);
  drawPlayer();
}

function setScore(nextScore) {
  score = nextScore;
  scoreElement.textContent = String(score).padStart(5, "0");
}

function setState(nextState) {
  state = nextState;
  gameStatus.textContent = {
    [GAME_STATES.LOADING]: "LOADING GAME",
    [GAME_STATES.READY]: "READY WHEN YOU ARE",
    [GAME_STATES.RUNNING]: "RUN IN PROGRESS",
    [GAME_STATES.OVER]: "RUN COMPLETE",
  }[nextState];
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

function startRun() {
  if (state !== GAME_STATES.READY && state !== GAME_STATES.OVER) return;

  setState(GAME_STATES.RUNNING);
  setScore(0);
  speed = Math.max(330, width * 0.46);
  spawnTimer = 0.8;
  elapsed = 0;
  distance = 0;
  obstacles = [];
  PLAYER.y = groundY - PLAYER.height;
  PLAYER.velocityY = 0;
  PLAYER.grounded = true;
  overlay.classList.add("is-hidden");
  lastFrameTime = performance.now();
}

function jump() {
  if (state !== GAME_STATES.RUNNING || !PLAYER.grounded) return;
  PLAYER.velocityY = physics.jumpVelocity;
  PLAYER.grounded = false;
}

function addObstacle() {
  const obstacleHeight = 28 + Math.random() * 22;
  const obstacleWidth = 20 + Math.random() * 13;
  obstacles.push({
    x: width + obstacleWidth,
    y: groundY - obstacleHeight,
    width: obstacleWidth,
    height: obstacleHeight,
  });
  spawnTimer = 0.95 + Math.random() * 0.8;
}

function intersects(player, obstacle) {
  const insetX = 7;
  const insetY = 5;
  return (
    player.x + insetX < obstacle.x + obstacle.width &&
    player.x + player.width - insetX > obstacle.x &&
    player.y + insetY < obstacle.y + obstacle.height &&
    player.y + player.height > obstacle.y
  );
}

function endRun() {
  setState(GAME_STATES.OVER);
  bestScore = Math.max(bestScore, score);
  bestScoreElement.textContent = String(bestScore).padStart(5, "0");
  showOverlay(
    "RUN COMPLETE",
    "Echo lost.",
    `You ran ${score} ${score === 1 ? "meter" : "meters"}. Ready to try again?`,
    "RUN AGAIN",
  );
}

function update(delta) {
  elapsed += delta;
  distance += speed * delta;
  speed += delta * 5;
  setScore(Math.floor(distance / 10));

  if (!PLAYER.grounded) {
    PLAYER.velocityY += physics.gravity * delta;
    PLAYER.y += PLAYER.velocityY * delta;
    if (PLAYER.y + PLAYER.height >= groundY) {
      PLAYER.y = groundY - PLAYER.height;
      PLAYER.velocityY = 0;
      PLAYER.grounded = true;
    }
  }

  spawnTimer -= delta;
  if (spawnTimer <= 0) addObstacle();

  obstacles.forEach((obstacle) => {
    obstacle.x -= speed * delta;
    if (intersects(PLAYER, obstacle)) endRun();
  });
  obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width > 0);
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
  overlayKicker.textContent = "SYSTEM ONLINE";
  overlayTitle.textContent = "Ready to run?";
  overlayCopy.textContent = "Jump over the glitches and beat your best.";
  loadingIndicator.hidden = true;
  startButton.hidden = false;
  gameStatus.textContent = "READY WHEN YOU ARE";
}

startButton.addEventListener("click", startRun);
jumpButton.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  jump();
});
canvas.addEventListener("pointerdown", () => {
  if (state === GAME_STATES.RUNNING) jump();
});
document.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === " " || key === "arrowup" || key === "w") {
    event.preventDefault();
    if (state === GAME_STATES.RUNNING) jump();
    else if (state === GAME_STATES.READY || state === GAME_STATES.OVER) startRun();
  }
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) lastFrameTime = performance.now();
});

if ("ResizeObserver" in window) {
  new ResizeObserver(resizeCanvas).observe(canvasWrap);
} else {
  window.addEventListener("resize", resizeCanvas);
}

resizeCanvas();
window.requestAnimationFrame(frame);
window.setTimeout(finishLoading, 550);
