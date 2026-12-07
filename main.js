"use strict";

const directions = ["left", "right"];
const directionLabels = { left: "LEFT", right: "RIGHT" };
const directionIcons = { left: "←", right: "→" };
const sequenceElements = [
  document.getElementById("step-0"),
  document.getElementById("step-1"),
];
const player = document.getElementById("player");
const countdown = document.getElementById("countdown");
const arenaMessage = document.getElementById("arena-message");
const statusText = document.getElementById("status-text");
const status = document.getElementById("status");
const button = document.getElementById("start-button");
const buttonLabel = document.getElementById("button-label");
const sequenceCaption = document.getElementById("sequence-caption");

let sequence = ["left", "right"];
let phase = "ready";
let playerOffset = 0;
let inputIndex = 0;
let countdownTimer;
let demoTimer;
let attemptTimer;

function setStatus(message, kind) {
  statusText.textContent = message;
  status.classList.toggle("is-good", kind === "good");
  status.classList.toggle("is-error", kind === "error");
}

function setPhase(nextPhase, message) {
  phase = nextPhase;
  arenaMessage.textContent = message;
  arenaMessage.classList.toggle("is-hidden", !message);
}

function renderSequence() {
  sequence.forEach((direction, index) => {
    const step = sequenceElements[index];
    step.querySelector(".direction-icon").textContent = directionIcons[direction];
    step.querySelector(".direction-word").textContent = directionLabels[direction];
  });
}

function movePlayer(direction) {
  playerOffset += direction === "left" ? -104 : 104;
  playerOffset = Math.max(-156, Math.min(156, playerOffset));
  player.style.setProperty("--player-x", `${playerOffset}px`);
  player.classList.remove("is-moving");
  void player.offsetWidth;
  player.classList.add("is-moving");
  window.setTimeout(() => player.classList.remove("is-moving"), 440);
}

function highlightStep(index) {
  sequenceElements.forEach((step, stepIndex) => {
    step.classList.toggle("is-active", stepIndex === index);
    step.classList.toggle("is-complete", stepIndex < index);
  });
}

function clearTimers() {
  window.clearInterval(countdownTimer);
  window.clearTimeout(demoTimer);
  window.clearTimeout(attemptTimer);
}

function showCountdown(onComplete, label) {
  let number = 3;
  countdown.hidden = false;
  countdown.textContent = number;
  arenaMessage.textContent = label;
  arenaMessage.classList.remove("is-hidden");
  setStatus(label, null);

  countdownTimer = window.setInterval(() => {
    number -= 1;
    if (number === 0) {
      window.clearInterval(countdownTimer);
      countdown.textContent = "GO";
      window.setTimeout(() => {
        countdown.hidden = true;
        onComplete();
      }, 450);
      return;
    }
    countdown.textContent = number;
  }, 800);
}

function playDemo(index) {
  if (index >= sequence.length) {
    sequenceElements.forEach((step) => step.classList.remove("is-active", "is-complete"));
    playerOffset = 0;
    player.style.setProperty("--player-x", "0px");
    setPhase("waiting", "Your turn — repeat the moves");
    sequenceCaption.textContent = "Your turn to repeat the pattern";
    setStatus("Get ready to echo the sequence", null);
    buttonLabel.textContent = "REPLAY SEQUENCE";
    button.disabled = false;
    return;
  }

  highlightStep(index);
  setStatus(`Watch move ${index + 1} of 2`, null);
  movePlayer(sequence[index]);
  demoTimer = window.setTimeout(() => playDemo(index + 1), 900);
}

function beginAttempt() {
  inputIndex = 0;
  highlightStep(0);
  sequenceCaption.textContent = "Repeat the moves in order";
  setPhase("playing", "Repeat the sequence");
  setStatus("Move 1 of 2 — use the arrow keys or A / D", null);
  button.disabled = true;
  attemptTimer = window.setTimeout(() => {
    if (phase === "playing") finishAttempt(false);
  }, 12000);
}

function startTraining() {
  clearTimers();
  button.disabled = true;
  playerOffset = 0;
  player.style.setProperty("--player-x", "0px");
  highlightStep(-1);
  sequenceCaption.textContent = "Memorize these two moves";
  setPhase("countdown", "Watch the sequence");
  showCountdown(() => {
    setPhase("demo", "Watch the sequence");
    playDemo(0);
  }, "Watch the sequence");
}

function finishAttempt(success) {
  window.clearTimeout(attemptTimer);
  sequenceElements.forEach((step) => step.classList.remove("is-active"));
  if (success) {
    sequenceElements.forEach((step) => step.classList.add("is-complete"));
    setPhase("complete", "Perfect! Pattern matched");
    setStatus("Perfect match — nice work!", "good");
    buttonLabel.textContent = "TRAIN AGAIN";
  } else {
    setPhase("missed", "Not quite — give it another try");
    setStatus("Sequence missed — watch again and retry", "error");
    buttonLabel.textContent = "TRY AGAIN";
  }
  button.disabled = false;
}

function handleMove(direction) {
  if (phase !== "playing") return;

  movePlayer(direction);
  if (direction === sequence[inputIndex]) {
    sequenceElements[inputIndex].classList.remove("is-active");
    sequenceElements[inputIndex].classList.add("is-complete");
    inputIndex += 1;
    if (inputIndex === sequence.length) {
      finishAttempt(true);
      return;
    }
    highlightStep(inputIndex);
    setStatus("Move 2 of 2 — one more!", null);
    return;
  }
  finishAttempt(false);
}

button.addEventListener("click", () => {
  if (phase === "waiting") {
    setPhase("countdown", "Get ready to repeat");
    button.disabled = true;
    showCountdown(beginAttempt, "Get ready to repeat");
    return;
  }
  startTraining();
});

document.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === "enter" && !button.disabled) {
    button.click();
    return;
  }
  if (key === "arrowleft" || key === "a") {
    event.preventDefault();
    handleMove("left");
  } else if (key === "arrowright" || key === "d") {
    event.preventDefault();
    handleMove("right");
  }
});

renderSequence();