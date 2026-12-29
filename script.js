(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const startOverlay = document.getElementById("startOverlay");
  const startButton = document.getElementById("startButton");
  const messageEl = document.getElementById("message");
  const stageLabel = document.getElementById("stageLabel");
  const stageName = document.getElementById("stageName");
  const recordStatus = document.getElementById("recordStatus");
  const echoStatus = document.getElementById("echoStatus");
  const syncText = document.getElementById("syncText");
  const timerText = document.getElementById("timerText");
  const beatText = document.getElementById("beatText");
  const beatMarker = document.getElementById("beatMarker");

  const W = canvas.width;
  const H = canvas.height;
  const BPM = 118;
  const BEAT_SECONDS = 60 / BPM;
  const RECORD_SECONDS = 6;
  const GRAVITY = 1700;
  const MOVE_SPEED = 270;
  const JUMP_SPEED = 610;
  const keys = {};
  let started = false;
  let paused = false;
  let stageIndex = 0;
  let lastTime = 0;
  let musicTime = 0;
  let beatCount = 1;
  let lastBeat = -1;
  let recording = false;
  let recordingTime = 0;
  let recordingFrames = [];
  let recordingFrames2 = [];
  let recordingFrames3 = [];
  let recordStart = null;
  let recordStart2 = null;
  let recordStart3 = null;
  let recordingSlot = 0;
  let replaying = false;
  let replayTime = 0;
  let replayFrame = 0;
  let replaying2 = false;
  let replayTime2 = 0;
  let replayFrame2 = 0;
  let replayReverse2 = false;
  let echo2ReversedReplay = false;
  let replaying3 = false;
  let replayTime3 = 0;
  let replayFrame3 = 0;
  let reverseSequence = [];
  let syncScore = 0;
  let syncHits = 0;
  let syncChecks = 0;
  let messageTimer = 0;
  let stageComplete = false;
  let levelTimer = null;
  let finalRunSeconds = 0;

  const stages = [
    {
      name: "FIRST ECHO",
      hint: "Jump across platforms. Record the far switch route, replay it, and hold both switches.",
      start: { x: 55, y: 410 },
      finish: { x: 885, y: 390, w: 42, h: 70 },
      platforms: [
        { x: 0, y: 475, w: 960, h: 65 },
        { x: 270, y: 390, w: 120, h: 18 },
        { x: 510, y: 335, w: 110, h: 18 },
        { x: 690, y: 400, w: 120, h: 18 }
      ],
      switches: [
        { x: 145, y: 453, w: 50, h: 22, kind: "player" },
        { x: 535, y: 313, w: 50, h: 22, kind: "echo" }
      ],
      gate: { x: 780, y: 270, w: 24, h: 205 },
      hazards: [],
      echoStart: { x: 55, y: 410 }
    },
    {
      name: "NEON DISTRICT",
      hint: "Record two routes. Replay both echoes, ride moving platforms, time disappearing platforms, and avoid rotating obstacles before the countdown ends.",
      start: { x: 45, y: 410 },
      finish: { x: 875, y: 380, w: 42, h: 80 },
      platforms: [
        { x: 0, y: 475, w: 190, h: 65 },
        { x: 420, y: 475, w: 95, h: 65 },
        { x: 700, y: 475, w: 260, h: 65 },
        { x: 310, y: 340, w: 110, h: 18 },
        { x: 545, y: 300, w: 115, h: 18 }
      ],
      switches: [
        { x: 115, y: 453, w: 50, h: 22, kind: "player" },
        { x: 575, y: 278, w: 50, h: 22, kind: "echo" },
        { x: 650, y: 453, w: 50, h: 22, kind: "echo2" }
      ],
      gate: { x: 790, y: 290, w: 24, h: 185 },
      hazards: [
        { x: 515, y: 460, w: 50, h: 15, kind: "spike" },
        { x: 660, y: 460, w: 40, h: 15, kind: "spike" }
      ],
      replayPlatform: { x: 190, y: 475, w: 230, h: 65 },
      movingPlatforms: [
        { x: 245, y: 365, baseX: 245, baseY: 365, w: 85, h: 18, axis: "x", range: 70, speed: 1.15 },
        { x: 585, y: 385, baseX: 585, baseY: 385, w: 80, h: 18, axis: "y", range: 65, speed: 1.45 }
      ],
      replayOnlyMovingPlatforms: true,
      disappearingPlatforms: [
        { x: 530, y: 430, w: 65, h: 18, cycle: 2.4, visibleFor: 1.35 },
        { x: 605, y: 390, w: 65, h: 18, cycle: 2.4, visibleFor: 1.35 },
        { x: 680, y: 430, w: 65, h: 18, cycle: 2.4, visibleFor: 1.35 }
      ],
      timeLimit: 45,
      rotatingBarriers: [
        { cx: 360, cy: 410, length: 115, thickness: 16, speed: 1.1, phase: 0 },
        { cx: 605, cy: 405, length: 95, thickness: 16, speed: -1.35, phase: 1.2 }
      ],
      movingObstacles: [
        { x: 260, y: 340, baseX: 260, baseY: 340, w: 34, h: 34, axis: "x", range: 85, speed: 1.25 },
        { x: 525, y: 255, baseX: 525, baseY: 255, w: 34, h: 34, axis: "y", range: 55, speed: 1.55 }
      ],
      finalChallenge: true,
      echoStart: { x: 45, y: 410 }
    },
    {
      name: "DOUBLE PULSE",
      hint: "FINAL ECHO: record three routes, reverse Echo 2, replay all echoes, cross moving/disappearing platforms, avoid obstacles, and synchronize all four switches before 60 seconds.",
      start: { x: 45, y: 410 },
      finish: { x: 880, y: 390, w: 42, h: 70 },
      platforms: [
        { x: 0, y: 475, w: 960, h: 65 },
        { x: 205, y: 390, w: 62, h: 18 },
        { x: 350, y: 325, w: 58, h: 18 },
        { x: 510, y: 390, w: 58, h: 18 },
        { x: 690, y: 330, baseX: 690, baseY: 330, w: 62, h: 18 },
        { x: 765, y: 430, w: 45, h: 18 }
      ],
      movingPlatforms: [
        { x: 285, y: 275, baseX: 285, baseY: 275, w: 72, h: 18, axis: "x", range: 62, speed: 1.2 },
        { x: 560, y: 255, baseX: 560, baseY: 255, w: 72, h: 18, axis: "y", range: 52, speed: 1.55 }
      ],
      disappearingPlatforms: [
        { x: 255, y: 355, w: 58, h: 18, cycle: 2.2, visibleFor: 1.25 },
        { x: 420, y: 295, w: 58, h: 18, cycle: 2.2, visibleFor: 1.25 },
        { x: 595, y: 355, w: 58, h: 18, cycle: 2.2, visibleFor: 1.25 }
      ],
      switches: [
        { x: 120, y: 453, w: 50, h: 22, kind: "player" },
        { x: 720, y: 308, w: 50, h: 22, kind: "echo" },
        { x: 650, y: 453, w: 50, h: 22, kind: "echo2" },
        { x: 795, y: 453, w: 50, h: 22, kind: "echo3" }
      ],
      gate: { x: 820, y: 275, w: 24, h: 200 },
      hazards: [
        { x: 300, y: 460, w: 55, h: 15, kind: "spike" },
        { x: 450, y: 460, w: 55, h: 15, kind: "spike" },
        { x: 610, y: 460, w: 55, h: 15, kind: "spike" },
        { x: 275, y: 350, w: 30, h: 15, kind: "spike" },
        { x: 570, y: 350, baseY: 350, w: 30, h: 15, kind: "spike" }
      ],
      rotatingBarriers: [
        { cx: 360, cy: 410, length: 115, thickness: 16, speed: 1.1, phase: 0 },
        { cx: 605, cy: 405, length: 95, thickness: 16, speed: -1.35, phase: 1.2 }
      ],
      movingObstacles: [
        { x: 260, y: 340, baseX: 260, baseY: 340, w: 34, h: 34, axis: "x", range: 85, speed: 1.25 },
        { x: 525, y: 255, baseX: 525, baseY: 255, w: 34, h: 34, axis: "y", range: 55, speed: 1.55 }
      ],
      dynamicGeometry: {
        transformCycle: 4,
        platformShift: { x: 95, y: 55 },
        hazardShift: { y: 35 },
        barrierRadiusShift: 35
      },
      timeLimit: 60,
      echoStart: { x: 45, y: 410 }
    }

  ];

  function getRecordSeconds() {
    return stageIndex === 2 ? 9 : RECORD_SECONDS;
  }

  let player;
  let echo;
  let echo2;
  let echo3;
  let currentStage;

  function makeBody(x, y, w = 28, h = 42) {
    return { x, y, w, h, vx: 0, vy: 0, grounded: false, facing: 1 };
  }

  function loadStage(index) {
    stageIndex = index;
    currentStage = stages[index];
    player = makeBody(currentStage.start.x, currentStage.start.y);
    echo = makeBody(currentStage.echoStart.x, currentStage.echoStart.y);
    echo.active = false;
    echo.alpha = .45;
    echo2 = makeBody(currentStage.echoStart.x, currentStage.echoStart.y);
    echo2.active = false;
    echo2.alpha = .45;
    echo3 = makeBody(currentStage.echoStart.x, currentStage.echoStart.y);
    echo3.active = false;
    echo3.alpha = .45;
    recording = false;
    recordingFrames = [];
    recordingFrames2 = [];
    recordingFrames3 = [];
    recordingTime = 0;
    recordStart = null;
    recordStart2 = null;
    recordStart3 = null;
    recordingSlot = 0;
    replaying = false;
    replayTime = 0;
    replayFrame = 0;
    replaying2 = false;
    replayTime2 = 0;
    replayFrame2 = 0;
    replaying3 = false;
    replayTime3 = 0;
    replayFrame3 = 0;
    replayReverse2 = false;
    echo2ReversedReplay = false;
    reverseSequence = [];
    stageComplete = false;
    syncScore = 0;
    syncHits = 0;
    syncChecks = 0;
    levelTimer = currentStage.timeLimit || null;
    finalRunSeconds = 0;
    currentStage.switches.forEach(s => { s.active = false; });
    currentStage.gate.open = false;
    if (currentStage.movingPlatforms) {
      currentStage.movingPlatforms.forEach(p => {
        p.x = p.baseX;
        p.y = p.baseY;
        p.prevX = p.x;
        p.prevY = p.y;
      });
    }
    stageLabel.textContent = `STAGE ${index + 1} / ${stages.length}`;
    stageName.textContent = currentStage.name;
    recordStatus.textContent = "READY";
    echoStatus.textContent = "EMPTY";
    syncText.textContent = "0%";
    timerText.textContent = levelTimer ? `${levelTimer.toFixed(1)} SEC` : "--";
    showMessage(currentStage.hint);
  }

  function showMessage(text) {
    messageEl.textContent = text;
    messageEl.classList.add("show");
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => messageEl.classList.remove("show"), 3200);
  }

  function beginRecording() {
    if (!started || paused || recording || replaying || replaying2 || replaying3) return;
    recording = true;
    const slot = recordingSlot;
    if (slot === 0) {
      recordingFrames = [];
      recordStart = { x: player.x, y: player.y };
    } else if (slot === 1) {
      recordingFrames2 = [];
      recordStart2 = { x: player.x, y: player.y };
    } else {
      recordingFrames3 = [];
      recordStart3 = { x: player.x, y: player.y };
    }
    recordingTime = 0;
    const seconds = getRecordSeconds();
    recordStatus.textContent = `REC ${seconds} SEC ●`;
    showMessage(`RECORDING SLOT ${slot + 1} — MOVE TO THE BEAT`);
  }

  function stopRecording() {
    recording = false;
    recordStatus.textContent = "SAVED";
    const savedSlot = recordingSlot;
    const frames = savedSlot === 0 ? recordingFrames : savedSlot === 1 ? recordingFrames2 : recordingFrames3;
    echoStatus.textContent = `SLOT ${savedSlot + 1}: ${frames.length} FRAMES`;
    recordingSlot = (recordingSlot + 1) % 3;
    showMessage(`SLOT ${savedSlot + 1} SAVED — NEXT R RECORDS SLOT ${recordingSlot + 1}`);
  }

  function startReplay() {
    if (!started || paused || recording || recordingFrames.length === 0) {
      if (recordingFrames.length === 0) showMessage("RECORD SLOT 1 WITH R FIRST");
      return;
    }
    replaying = true;
    replayTime = 0;
    replayFrame = 0;
    echo = makeBody(recordStart.x, recordStart.y);
    echo.active = true;
    echo.alpha = .45;
    echoStatus.textContent = "ECHO 1 PLAYING";
    showMessage("ECHO 1 REPLAY — WATCH ITS ROUTE");
  }

  function startReplay2() {
    startReplay2Direction(false);
  }

  function startReplay3() {
    if (!started || paused || recording || recordingFrames3.length === 0) {
      if (recordingFrames3.length === 0) showMessage("RECORD SLOT 3 WITH R FIRST");
      return;
    }
    replaying3 = true;
    replayTime3 = 0;
    replayFrame3 = 0;
    echo3 = makeBody(recordStart3.x, recordStart3.y);
    echo3.active = true;
    echo3.alpha = .45;
    echoStatus.textContent = "ECHO 3 PLAYING";
    showMessage("ECHO 3 REPLAY — WATCH ITS ROUTE");
  }

  function startReplay2Reverse() {
    startReplay2Direction(true);
  }

  function startReplay2Direction(reverse) {
    if (!started || paused || recording || recordingFrames2.length === 0) {
      if (recordingFrames2.length === 0) showMessage("RECORD SLOT 2 WITH R FIRST");
      return;
    }
    replaying2 = true;
    replayTime2 = 0;
    replayReverse2 = reverse;
    replayFrame2 = reverse ? recordingFrames2.length - 1 : 0;
    echo2ReversedReplay = reverse;
    if (reverse) {
      reverseSequence = recordingFrames2.map((frame, index) => ({
        index,
        left: frame.left,
        right: frame.right,
        jump: frame.jump,
        crouch: frame.crouch
      })).reverse();
    }
    echo2 = makeBody(recordStart2.x, recordStart2.y);
    echo2.active = true;
    echo2.alpha = .45;
    echoStatus.textContent = "ECHO 2 PLAYING";
    showMessage(reverse ? "ECHO 2 REVERSE — ACTIONS PLAY BACKWARD" : "ECHO 2 REPLAY — TIME ITS ENTRY");
  }

  function startReplayBoth() {
    const available = [
      recordingFrames.length > 0,
      recordingFrames2.length > 0,
      recordingFrames3.length > 0
    ];
    if (!available.some(Boolean)) {
      showMessage("RECORD A ROUTE WITH R FIRST");
      return;
    }
    if (available[0]) startReplay();
    if (available[1]) startReplay2();
    if (available[2]) startReplay3();
    const count = available.filter(Boolean).length;
    echoStatus.textContent = count === 1 ? "1 ECHO PLAYING" :
      count === 2 ? "2 ECHOES PLAYING" : "3 ECHOES PLAYING";
    showMessage(count === 1 ? "ECHO REPLAY — WATCH ITS ROUTE" :
      `${count} ECHOES REPLAY — WATCH THEIR ROUTES`);
  }

  function captureFrame() {
    const frame = {
      left: !!(keys.ArrowLeft || keys.KeyA),
      right: !!(keys.ArrowRight || keys.KeyD),
      jump: !!(keys.ArrowUp || keys.KeyW || keys.Space),
      crouch: !!(keys.ArrowDown || keys.KeyS),
      beat: isOnBeat()
    };
    (recordingSlot === 0 ? recordingFrames : recordingSlot === 1 ? recordingFrames2 : recordingFrames3).push(frame);
  }

  function isOnBeat() {
    const beatPhase = (musicTime % BEAT_SECONDS) / BEAT_SECONDS;
    return beatPhase < .16 || beatPhase > .84;
  }

  function updateRecording(dt) {
    if (!recording) return;
    captureFrame();
    recordingTime += dt;
    recordStatus.textContent = `${Math.max(0, getRecordSeconds() - recordingTime).toFixed(1)} SEC`;
    if (recordingTime >= getRecordSeconds()) stopRecording();
  }

  function replayFrameAt(dt) {
    if (!replaying) return;
    replayTime += dt;
    const targetFrame = Math.floor(replayTime / (1 / 60));
    while (replayFrame < targetFrame && replayFrame < recordingFrames.length) {
      applyInput(echo, recordingFrames[replayFrame], dt);
      replayFrame++;
    }
    if (replayFrame >= recordingFrames.length) {
      replaying = false;
      echo.active = false;
      if (!replaying && !replaying2) {
        echoStatus.textContent = "REPLAYED";
        showMessage("BOTH ECHOES COMPLETE");
      }
    }
  }

  function replayFrameAt2(dt) {
    if (!replaying2) return;
    replayTime2 += dt;
    const targetFrame = Math.floor(replayTime2 / (1 / 60));
    if (replayReverse2) {
      while (replayFrame2 >= 0 && replayFrame2 > recordingFrames2.length - 1 - targetFrame) {
        const frame = recordingFrames2[replayFrame2];
        applyInput(echo2, frame, dt);
        replayFrame2--;
      }

    } else {
      while (replayFrame2 < targetFrame && replayFrame2 < recordingFrames2.length) {
        const frame = recordingFrames2[replayFrame2];
        applyInput(echo2, frame, dt);
        replayFrame2++;
      }
    }
    if ((replayReverse2 && replayFrame2 < 0) || (!replayReverse2 && replayFrame2 >= recordingFrames2.length)) {
      replaying2 = false;
      echo2.active = false;
      if (!replaying && !replaying2) {
        echoStatus.textContent = "REPLAYED";
        showMessage("BOTH ECHOES COMPLETE");
      }
    }
  }

  function replayFrameAt3(dt) {
    if (!replaying3) return;
    replayTime3 += dt;
    const targetFrame = Math.floor(replayTime3 / (1 / 60));
    while (replayFrame3 < targetFrame && replayFrame3 < recordingFrames3.length) {
      applyInput(echo3, recordingFrames3[replayFrame3], dt);
      replayFrame3++;
    }
    if (replayFrame3 >= recordingFrames3.length) {
      replaying3 = false;
      echo3.active = false;
      if (!replaying && !replaying2 && !replaying3) {
        echoStatus.textContent = "REPLAYED";
        showMessage("THREE ECHOES COMPLETE");
      }
    }
  }

  function applyInput(body, input, dt) {
    let dir = 0;
    if (input.left) dir -= 1;
    if (input.right) dir += 1;
    body.vx = dir * MOVE_SPEED;
    if (input.crouch) {
      body.vx = dir * (MOVE_SPEED * .55);
      if (!body.crouching) {
        body.y += 14;
        body.h = 28;
        body.crouching = true;
      }
    } else if (body.crouching) {
      body.y -= 14;
      body.h = 42;
      body.crouching = false;
    }
    if (dir) body.facing = dir;
    if (input.jump && body.grounded) {
      body.vy = -JUMP_SPEED;
      body.grounded = false;
    }
    if (input.beat && body === player) {
      syncHits++;
      syncChecks++;
      syncScore = Math.round((syncHits / Math.max(1, syncChecks)) * 100);
      syncText.textContent = `${syncScore}%`;
    }
  }

  function getPlayerInput() {
    return {
      left: !!(keys.ArrowLeft || keys.KeyA),
      right: !!(keys.ArrowRight || keys.KeyD),
      jump: !!(keys.ArrowUp || keys.KeyW || keys.Space),
      crouch: !!(keys.ArrowDown || keys.KeyS),
      beat: isOnBeat()
    };
  }

  function updateBody(body, dt) {
    body.vy += GRAVITY * dt;
    body.x += body.vx * dt;
    resolveHorizontal(body);
    body.y += body.vy * dt;
    body.grounded = false;
    resolveVertical(body);
    body.x = Math.max(0, Math.min(W - body.w, body.x));
    if (body.y > H + 120) respawn(body);
  }

  function resolveHorizontal(body) {
    for (const p of getCollisionPlatforms()) {
      if (overlap(body, p)) {
        if (body.vx > 0) body.x = p.x - body.w;
        if (body.vx < 0) body.x = p.x + p.w;
        body.vx = 0;
      }
    }
  }

  function resolveVertical(body) {
    for (const p of getCollisionPlatforms()) {
      if (overlap(body, p)) {
        if (body.vy >= 0 && body.y + body.h - body.vy * .016 <= p.y + 8) {
          body.y = p.y - body.h;
          body.vy = 0;
          body.grounded = true;
        } else if (body.vy < 0) {
          body.y = p.y + p.h;
          body.vy = 0;
        }

      }
    }
  }

  function getCollisionPlatforms() {
    const movingAll = currentStage.movingPlatforms || [];
    const moving = currentStage.replayOnlyMovingPlatforms && !replaying ? [] : movingAll;
    const disappearing = (currentStage.disappearingPlatforms || []).filter(p => p.active);
    if (replaying && currentStage.replayPlatform) {
      return [...currentStage.platforms, ...moving, ...disappearing, currentStage.replayPlatform];
    }
    return [...currentStage.platforms, ...moving, ...disappearing];
  }

  function updateDisappearingPlatforms() {
    if (!currentStage.disappearingPlatforms) return;
    currentStage.disappearingPlatforms.forEach(p => {
      const phase = musicTime % p.cycle;
      p.active = phase < p.visibleFor;
    });
  }

  function updateMovingPlatforms() {
    if (!currentStage.movingPlatforms) return;
    currentStage.movingPlatforms.forEach(p => {
      p.prevX = p.x;
      p.prevY = p.y;
      const offset = Math.sin(musicTime * p.speed) * p.range;
      p.x = p.axis === "x" ? p.baseX + offset : p.baseX;
      p.y = p.axis === "y" ? p.baseY + offset : p.baseY;
    });
  }

  function updateMovingObstacles() {
    if (!currentStage.movingObstacles) return;
    currentStage.movingObstacles.forEach(o => {
      const offset = Math.sin(musicTime * o.speed) * o.range;
      o.x = o.axis === "x" ? o.baseX + offset : o.baseX;
      o.y = o.axis === "y" ? o.baseY + offset : o.baseY;
    });
  }

  function updateDynamicGeometry() {
    if (!currentStage.dynamicGeometry) return;
    const config = currentStage.dynamicGeometry;
    const phase = (musicTime % config.transformCycle) / config.transformCycle;
    const pulse = Math.sin(phase * Math.PI * 2);
    const platform = currentStage.platforms.find(p => p.baseX === 690);
    if (platform) {
      platform.x = platform.baseX + pulse * config.platformShift.x;
      platform.y = platform.baseY + Math.cos(phase * Math.PI * 2) * config.platformShift.y;
    }
    const hazard = currentStage.hazards.find(h => h.baseY === 350);
    if (hazard) hazard.y = hazard.baseY + pulse * config.hazardShift.y;
    (currentStage.rotatingBarriers || []).forEach((b, index) => {
      const baseLength = index === 0 ? 115 : 95;
      b.length = baseLength + pulse * config.barrierRadiusShift;
    });
  }

  function getRotatingBarrierHitboxes() {
    if (!currentStage.rotatingBarriers) return [];
    return currentStage.rotatingBarriers.map(b => {
      const angle = musicTime * b.speed + b.phase;
      const dx = Math.cos(angle) * b.length / 2;
      const dy = Math.sin(angle) * b.length / 2;
      return {
        x: b.cx - Math.abs(dx) - b.thickness / 2,
        y: b.cy - Math.abs(dy) - b.thickness / 2,
        w: Math.abs(dx) * 2 + b.thickness,
        h: Math.abs(dy) * 2 + b.thickness,
        angle,
        cx: b.cx,
        cy: b.cy,
        length: b.length,
        thickness: b.thickness
      };
    });
  }

  function carryOnMovingPlatforms(body) {
    if (!currentStage.movingPlatforms || !body.grounded) return;
    if (currentStage.replayOnlyMovingPlatforms && !replaying) return;
    currentStage.movingPlatforms.forEach(p => {
      const onTop = body.x < p.x + p.w && body.x + body.w > p.x &&
        Math.abs(body.y + body.h - p.y) < 8;
      if (onTop) {
        body.x += p.x - p.prevX;
        body.y += p.y - p.prevY;
      }
    });
  }

  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x &&
      a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function respawn(body) {
    const start = body === player ? currentStage.start : currentStage.echoStart;
    body.x = start.x;
    body.y = start.y;
    body.vx = 0;
    body.vy = 0;
    if (body === player) showMessage("FALL — BACK TO THE START");
  }

  function updateSwitches() {
    const onBeat = isOnBeat();
    currentStage.switches.forEach(s => {
      const target = s.kind === "player" ? player : s.kind === "echo" ? echo :
        s.kind === "echo2" ? echo2 : echo3;
      s.active = overlap(target, s);
    });
    const playerSwitch = currentStage.switches.find(s => s.kind === "player");
    const echoSwitch = currentStage.switches.find(s => s.kind === "echo");
    const echo2Switch = currentStage.switches.find(s => s.kind === "echo2");
    const echo3Switch = currentStage.switches.find(s => s.kind === "echo3");
    const bothHeld = playerSwitch.active && echoSwitch.active;
    const tripleHeld = bothHeld && echo2Switch && echo2Switch.active;
    const quadHeld = tripleHeld && echo3Switch && echo3Switch.active;
    const finalHeld = currentStage.finalChallenge ? tripleHeld : quadHeld;
    if ((stageIndex === 2 || currentStage.finalChallenge) && finalHeld && onBeat &&
      (stageIndex !== 2 || echo2ReversedReplay)) {
      currentStage.gate.open = true;
      syncHits++;
      syncChecks++;
      syncScore = Math.round((syncHits / Math.max(1, syncChecks)) * 100);
      syncText.textContent = `${syncScore}%`;
    } else if (stageIndex !== 2 && !currentStage.finalChallenge && bothHeld) {
      currentStage.gate.open = true;
    }
  }

  function checkHazards(body) {
    for (const h of currentStage.hazards) {
      if (overlap(body, h)) {
        respawn(body);
        if (body === player) showMessage("SPIKE — BACK TO START");
      }
    }
    for (const o of currentStage.movingObstacles || []) {
      if (overlap(body, o)) {
        respawn(body);
        if (body === player) showMessage("OBSTACLE — BACK TO START");
      }
    }
    for (const b of getRotatingBarrierHitboxes()) {
      if (overlap(body, b)) {
        respawn(body);
        if (body === player) showMessage("BARRIER — BACK TO START");
      }
    }
  }

  function checkFinish() {
    if (!overlap(player, currentStage.finish)) return;
    if (!currentStage.gate.open) {
      const lockedMessage = stageIndex === 0 ?
        "FINISH LOCKED — STAND PLAYER SWITCH + ECHO SWITCH, THEN LEAVE" :
        stageIndex === 1 ?
          "FINISH LOCKED — REPLAY BOTH ECHOES" :
          "FINISH LOCKED — REVERSE ECHO 2 + ALL SWITCHES ON BEAT";
      showMessage(lockedMessage);
      return;
    }
    if (currentStage.gate.open) {
      if (stageComplete) return;
      stageComplete = true;
      if (stageIndex < stages.length - 1) {
        if (stageIndex === 0) {
          showLevelComplete();
        } else if (stageIndex === 1 && currentStage.finalChallenge) {
          showLevel2Complete();
        } else {
          showMessage("STAGE CLEAR — NEXT ECHO");
          setTimeout(() => loadStage(stageIndex + 1), 1400);
        }

        function showLevel2Complete() {
          paused = true;
          levelTimer = null;
          startOverlay.classList.remove("hidden");
          startOverlay.querySelector(".eyebrow").textContent = "LEVEL 2 COMPLETE";
          startOverlay.querySelector("h2").textContent = "Double Echo mastered.";
          startOverlay.querySelector("p:not(.eyebrow)").textContent =
            "You combined moving platforms, disappearing platforms, rotating obstacles, double echoes, and the countdown. Level 3 is now unlocked.";
          startButton.textContent = "ENTER LEVEL 3";
          startButton.onclick = () => {
            startOverlay.classList.add("hidden");
            startButton.onclick = null;
            paused = false;
            loadStage(2);
          };
        }

      } else {
        showFinalVictory();
      }

      function showFinalVictory() {
        paused = true;
        levelTimer = null;
        startOverlay.classList.remove("hidden");
        startOverlay.querySelector(".eyebrow").textContent = "FINAL ECHO COMPLETE";
        startOverlay.querySelector("h2").textContent = "You mastered the Echo.";
        startOverlay.querySelector("p:not(.eyebrow)").textContent =
          `Victory in ${finalRunSeconds.toFixed(1)} seconds. You recorded, reversed, replayed, synchronized, crossed, and escaped.`;
        startButton.textContent = "PLAY AGAIN";
        startButton.onclick = () => {
          startOverlay.classList.add("hidden");
          startButton.onclick = null;
          paused = false;
          started = true;
          loadStage(0);
        };
      }

      function showLevelComplete() {
        paused = true;
        startOverlay.classList.remove("hidden");
        startOverlay.querySelector(".eyebrow").textContent = "LEVEL 1 COMPLETE";
        startOverlay.querySelector("h2").textContent = "Echo unlocked.";
        startOverlay.querySelector("p:not(.eyebrow)").textContent =
          "You combined jumping, recording, replaying, platforms, and switch synchronization. Level 2 is now unlocked.";
        startButton.textContent = "ENTER LEVEL 2";
        startButton.onclick = () => {
          startOverlay.classList.add("hidden");
          startButton.onclick = null;
          paused = false;
          loadStage(1);
        };
      }
    }
  }

  function updateTimer(dt) {
    if (levelTimer === null || stageComplete) return;
    levelTimer -= dt;
    timerText.textContent = `${Math.max(0, levelTimer).toFixed(1)} SEC`;
    if (levelTimer <= 0) {
      levelTimer = 0;
      timerText.textContent = "0.0 SEC";
      const level = stageIndex + 1;
      showMessage(`TIME UP — LEVEL ${level} RESET`);
      paused = true;
      setTimeout(() => {
        paused = false;
        loadStage(stageIndex);
      }, 1200);
      levelTimer = null;
    }
  }

  function update(dt) {
    if (!started) return;
    if (paused) {
      updateTimer(dt);
      return;
    }
    musicTime += dt;
    if (stageIndex === 2 && levelTimer !== null) {
      finalRunSeconds += dt;
    }
    updateTimer(dt);
    const beat = Math.floor(musicTime / BEAT_SECONDS) + 1;
    if (beat !== lastBeat) {
      lastBeat = beat;
      beatCount = ((beat - 1) % 4) + 1;
      beatText.textContent = beatCount;
    }
    const markerPos = (musicTime % BEAT_SECONDS) / BEAT_SECONDS * 100;
    beatMarker.style.left = `${markerPos}%`;

    updateMovingPlatforms();
    updateMovingObstacles();
    updateDynamicGeometry();
    updateDisappearingPlatforms();
    carryOnMovingPlatforms(player);
    carryOnMovingPlatforms(echo);
    const input = getPlayerInput();
    applyInput(player, input, dt);
    updateBody(player, dt);
    updateRecording(dt);
    replayFrameAt(dt);
    replayFrameAt2(dt);
    replayFrameAt3(dt);
    if (replaying) updateBody(echo, dt);
    if (replaying2) updateBody(echo2, dt);
    if (replaying3) updateBody(echo3, dt);
    updateSwitches();
    checkHazards(player);
    checkHazards(echo);
    checkHazards(echo2);
    checkHazards(echo3);
    checkFinish();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    if (stageIndex === 1) {
      gradient.addColorStop(0, "#18072b");
      gradient.addColorStop(.55, "#09182c");
      gradient.addColorStop(1, "#050911");
    } else if (stageIndex === 2) {
      gradient.addColorStop(0, "#250d33");
      gradient.addColorStop(.55, "#10182c");
      gradient.addColorStop(1, "#09070d");
    } else {
      gradient.addColorStop(0, "#0d1b22");
      gradient.addColorStop(1, "#071014");
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = stageIndex === 1 ? "rgba(255,77,145,.10)" :
      stageIndex === 2 ? "rgba(255,230,109,.10)" : "rgba(49,247,223,.07)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    if (stageIndex === 1 || stageIndex === 2) {
      ctx.fillStyle = "rgba(255,77,145,.65)";
      for (let i = 0; i < 45; i++) {
        const x = (i * 83 + 31) % W;
        const y = (i * 47 + 17) % 245;
        ctx.fillRect(x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
      }
      ctx.fillStyle = "rgba(49,247,223,.12)";
      for (let x = 0; x < W; x += 95) {
        const height = 55 + ((x / 95) % 4) * 18;
        ctx.fillRect(x, H - 185 - height, 65, height);
        ctx.fillStyle = "rgba(255,77,145,.2)";
        ctx.fillRect(x + 10, H - 175 - height, 4, 8);
        ctx.fillRect(x + 28, H - 160 - height, 4, 8);
        ctx.fillStyle = "rgba(49,247,223,.12)";
      }
      if (stageIndex === 2) {
        ctx.fillStyle = "rgba(255,230,109,.10)";
        for (let x = 0; x < W; x += 55) {
          ctx.fillRect(x, 80, 18, H - 80);
        }
      }
    }

    const pulse = .5 + .5 * Math.sin(musicTime * Math.PI * 2 / BEAT_SECONDS);
    ctx.fillStyle = `rgba(49,247,223,${.025 + pulse * .025})`;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 90 + pulse * 25, 0, Math.PI * 2);
    ctx.fill();

    currentStage.platforms.forEach(p => {
      ctx.fillStyle = "#1d3439";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = "#31f7df";
      ctx.fillRect(p.x, p.y, p.w, 3);
    });

    if (currentStage.dynamicGeometry) {
      const phase = (musicTime % currentStage.dynamicGeometry.transformCycle) /
        currentStage.dynamicGeometry.transformCycle;
      ctx.fillStyle = "rgba(49,247,223,.18)";
      ctx.fillRect(0, 70 + phase * 390, W, 2);
      ctx.fillStyle = "rgba(255,230,109,.22)";
      ctx.fillRect(0, 460 - phase * 390, W, 2);
    }

    if (currentStage.movingPlatforms) {
      currentStage.movingPlatforms.forEach(p => {
        const active = !currentStage.replayOnlyMovingPlatforms || replaying;
        ctx.globalAlpha = active ? 1 : .24;
        ctx.fillStyle = stageIndex === 1 ? "#69236d" : "#1d3439";
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = stageIndex === 1 ? "#ff4d91" : "#31f7df";
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 12;
        ctx.fillRect(p.x, p.y, p.w, 3);
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
        if (!active) {
          ctx.fillStyle = "#809da2";
          ctx.font = "900 9px Segoe UI";
          ctx.textAlign = "center";
          ctx.fillText("REPLAY REQUIRED", p.x + p.w / 2, p.y - 8);
        }
      });
    }

    if (currentStage.disappearingPlatforms) {
      currentStage.disappearingPlatforms.forEach(p => {
        ctx.globalAlpha = p.active ? 1 : .18;
        ctx.fillStyle = p.active ? "#ffe66d" : "#809da2";
        ctx.shadowColor = p.active ? "#ffe66d" : "transparent";
        ctx.shadowBlur = p.active ? 14 : 0;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.shadowBlur = 0;
        ctx.fillStyle = p.active ? "#fff4a8" : "#4a6065";
        ctx.fillRect(p.x, p.y, p.w, 3);
        ctx.globalAlpha = 1;
        if (!p.active) {
          ctx.fillStyle = "#809da2";
          ctx.font = "900 9px Segoe UI";
          ctx.textAlign = "center";
          ctx.fillText("WAIT", p.x + p.w / 2, p.y - 8);
        }
      });
    }

    if (replaying && currentStage.replayPlatform) {
      const p = currentStage.replayPlatform;
      const pulse = .55 + .45 * Math.sin(musicTime * Math.PI * 4);
      ctx.fillStyle = `rgba(255,77,145,${.28 + pulse * .16})`;
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = "#ff4d91";
      ctx.shadowColor = "#ff4d91";
      ctx.shadowBlur = 16;
      ctx.fillRect(p.x, p.y, p.w, 4);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffc0da";
      ctx.font = "900 11px Segoe UI";
      ctx.textAlign = "center";
      ctx.fillText("ECHO BRIDGE", p.x + p.w / 2, p.y - 10);
    }

    currentStage.hazards.forEach(h => {
      ctx.fillStyle = "#ff4d91";
      const spikes = Math.floor(h.w / 15);
      for (let i = 0; i < spikes; i++) {
        ctx.beginPath();
        ctx.moveTo(h.x + i * 15, h.y + h.h);
        ctx.lineTo(h.x + i * 15 + 7.5, h.y);
        ctx.lineTo(h.x + (i + 1) * 15, h.y + h.h);
        ctx.fill();
      }
    });

    if (currentStage.movingObstacles) {
      currentStage.movingObstacles.forEach(o => {
        ctx.fillStyle = "#ff4d91";
        ctx.shadowColor = "#ff4d91";
        ctx.shadowBlur = 14;
        ctx.fillRect(o.x, o.y, o.w, o.h);
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ffc0da";
        ctx.fillRect(o.x + 7, o.y + 7, o.w - 14, o.h - 14);
      });
    }

    getRotatingBarrierHitboxes().forEach(b => {
      ctx.save();
      ctx.translate(b.cx, b.cy);
      ctx.rotate(b.angle);
      ctx.fillStyle = "#ffe66d";
      ctx.shadowColor = "#ffe66d";
      ctx.shadowBlur = 12;
      ctx.fillRect(-b.length / 2, -b.thickness / 2, b.length, b.thickness);
      ctx.fillStyle = "#fff4a8";
      ctx.fillRect(-b.length / 2 + 8, -3, b.length - 16, 6);
      ctx.restore();
      ctx.shadowBlur = 0;
    });

    currentStage.switches.forEach(s => {
      ctx.fillStyle = s.active ? "#ffe66d" : "#48595d";
      ctx.fillRect(s.x, s.y + (s.active ? 8 : 0), s.w, s.h - (s.active ? 8 : 0));
      ctx.fillStyle = s.kind === "echo" ? "#ff4d91" : "#31f7df";
      ctx.fillRect(s.x + 5, s.y + (s.active ? 8 : 0), s.w - 10, 4);
      if (stageIndex === 2) {
        ctx.fillStyle = isOnBeat() ? "#ffe66d" : "#809da2";
        ctx.font = "900 10px Segoe UI";
        ctx.textAlign = "center";
        ctx.fillText(isOnBeat() ? "BEAT!" : "WAIT", s.x + s.w / 2, s.y - 8);
      }
    });

    const gate = currentStage.gate;
    ctx.fillStyle = gate.open ? "rgba(49,247,223,.12)" : "#ff4d91";
    ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
    if (!gate.open) {
      ctx.fillStyle = "#ffe66d";
      for (let y = gate.y + 12; y < gate.y + gate.h; y += 26) ctx.fillRect(gate.x + 7, y, 10, 12);
    } else {
      ctx.fillStyle = "#31f7df";
      ctx.fillRect(gate.x, gate.y, gate.w, 5);
    }

    ctx.fillStyle = "#ffe66d";
    ctx.fillRect(currentStage.finish.x, currentStage.finish.y, currentStage.finish.w, currentStage.finish.h);
    ctx.fillStyle = "#071014";
    ctx.fillRect(currentStage.finish.x + 8, currentStage.finish.y + 8, currentStage.finish.w - 16, currentStage.finish.h - 16);
    ctx.fillStyle = "#ffe66d";
    ctx.font = "800 12px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("FINISH", currentStage.finish.x + currentStage.finish.w / 2, currentStage.finish.y - 12);

    if (echo.active) drawBody(echo, true);
    if (echo2.active) drawBody(echo2, true, true);
    if (echo3.active) drawBody(echo3, true, false, true);
    drawBody(player, false);
    drawRecordingIndicator();

    ctx.fillStyle = "#809da2";
    ctx.font = "700 12px Segoe UI";
    ctx.textAlign = "left";
    ctx.fillText(currentStage.hint, 24, 24);

    if (stageIndex === 2 && reverseSequence.length > 0) {
      ctx.fillStyle = "rgba(7,13,16,.92)";
      ctx.fillRect(24, 45, 360, 34);
      ctx.fillStyle = "#ffe66d";
      ctx.font = "900 10px Segoe UI";
      ctx.textAlign = "left";
      ctx.fillText("REVERSE ORDER", 34, 67);
      const maxSteps = Math.min(12, reverseSequence.length);
      for (let i = 0; i < maxSteps; i++) {
        const step = reverseSequence[i];
        const action = step.jump ? "J" : step.crouch ? "C" : step.left ? "L" : step.right ? "R" : "•";
        ctx.fillStyle = i === 0 ? "#ff4d91" : "#31f7df";
        ctx.fillText(`${i + 1}:${action}`, 130 + i * 20, 67);
      }
    }
  }

  function drawBody(body, isEcho, isEcho2 = false, isEcho3 = false) {
    ctx.save();
    ctx.globalAlpha = isEcho ? .68 : 1;
    if (isEcho) {
      const glow = 18 + 8 * Math.sin(musicTime * Math.PI * 4);
      ctx.shadowColor = isEcho3 ? "#31f7df" : isEcho2 ? "#ffe66d" : "#ff4d91";
      ctx.shadowBlur = glow;
      ctx.strokeStyle = isEcho3 ? "rgba(49,247,223,.45)" :
        isEcho2 ? "rgba(255,230,109,.45)" : "rgba(255,77,145,.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(body.x + body.w / 2, body.y + body.h / 2, 28 + glow * .25, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = isEcho3 ? "#31f7df" : isEcho2 ? "#ffe66d" : isEcho ? "#ff4d91" : "#31f7df";
    ctx.fillRect(body.x, body.y, body.w, body.h);
    ctx.fillStyle = isEcho3 ? "#bafff6" : isEcho2 ? "#fff4a8" : isEcho ? "#ffc0da" : "#071014";
    ctx.fillRect(body.x + (body.facing > 0 ? 18 : 5), body.y + 9, 5, 5);
    ctx.fillStyle = isEcho3 ? "#31f7df" : isEcho2 ? "#ffe66d" : isEcho ? "#ff4d91" : "#31f7df";
    ctx.fillRect(body.x + 4, body.y + body.h - 5, body.w - 8, 5);
    if (isEcho) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = isEcho3 ? "rgba(186,255,246,.75)" :
        isEcho2 ? "rgba(255,244,168,.75)" : "rgba(255,192,218,.75)";
      ctx.fillRect(body.x - 8, body.y + body.h - 2, 5, 3);
      ctx.fillRect(body.x - 15, body.y + body.h - 1, 3, 2);
    }
    ctx.restore();
  }

  function drawRecordingIndicator() {
    if (!recording) return;
    const pulse = .55 + .45 * Math.sin(musicTime * Math.PI * 4);
    ctx.save();
    ctx.fillStyle = "rgba(7,13,16,.88)";
    ctx.fillRect(W - 174, 18, 150, 42);
    ctx.fillStyle = "#ff4d91";
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.arc(W - 151, 39, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ff4d91";
    ctx.font = "900 14px Segoe UI";
    ctx.textAlign = "left";
    ctx.fillText("REC", W - 137, 44);
    ctx.fillStyle = "#eaffff";
    ctx.font = "700 12px Segoe UI";
    ctx.fillText(`${Math.max(0, getRecordSeconds() - recordingTime).toFixed(1)} SEC`, W - 92, 44);
    ctx.restore();
  }

  function loop(time) {
    const dt = Math.min(.032, (time - lastTime) / 1000 || 0);
    lastTime = time;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function handleKey(e, down) {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
    keys[e.code] = down;
    if (!down) return;
    if (e.code === "KeyR") beginRecording();
    if (e.code === "KeyE") startReplayBoth();
    if (e.code === "KeyQ") startReplay();
    if (e.code === "KeyF") startReplay2();
    if (e.code === "KeyC") startReplay3();
    if (e.code === "KeyX") startReplay2Reverse();
    if (e.code === "KeyP") paused = !paused;
  }

  window.addEventListener("keydown", e => handleKey(e, true));
  window.addEventListener("keyup", e => handleKey(e, false));
  window.addEventListener("blur", () => Object.keys(keys).forEach(k => { keys[k] = false; }));

  startButton.addEventListener("click", () => {
    if (startButton.onclick) return;
    started = true;
    paused = false;
    startOverlay.classList.add("hidden");
    startOverlay.querySelector("h2").textContent = "Record. Remember. Replay.";
    startOverlay.querySelector("p:not(.eyebrow)").textContent = "Move to the beat, record a route, then replay it as an echo to activate switches and open the way forward.";
    startButton.textContent = "START RUN";
    loadStage(0);
  });

  function bindTouch(id, code) {
    const el = document.getElementById(id);
    const down = e => { e.preventDefault(); keys[code] = true; };
    const up = e => { e.preventDefault(); keys[code] = false; };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  }
  bindTouch("touchLeft", "ArrowLeft");
  bindTouch("touchRight", "ArrowRight");
  bindTouch("touchJump", "ArrowUp");
  bindTouch("touchCrouch", "ArrowDown");
  document.getElementById("touchRecord").addEventListener("pointerdown", e => {
    e.preventDefault(); beginRecording();
  });
  document.getElementById("touchReplay").addEventListener("pointerdown", e => {
    e.preventDefault(); startReplayBoth();
  });
  document.getElementById("touchEcho1").addEventListener("pointerdown", e => {
    e.preventDefault(); startReplay();
  });
  document.getElementById("touchEcho2").addEventListener("pointerdown", e => {
    e.preventDefault(); startReplay2();
  });
  document.getElementById("touchEcho3").addEventListener("pointerdown", e => {
    e.preventDefault(); startReplay3();
  });
  document.getElementById("touchReverse2").addEventListener("pointerdown", e => {
    e.preventDefault(); startReplay2Reverse();
  });

  loadStage(0);
  requestAnimationFrame(loop);
})();
