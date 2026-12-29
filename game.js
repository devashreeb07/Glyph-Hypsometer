(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const hudState = document.getElementById("hud-state");
  const hudScore = document.getElementById("hud-score");
  const hudElevation = document.getElementById("hud-elevation");
  const hudTarget = document.getElementById("hud-target");
  const hudPressure = document.getElementById("hud-pressure");
  const hudGlyphs = document.getElementById("hud-glyphs");
  const hudLevel = document.getElementById("hud-level");
  const hudHeatFill = document.getElementById("hud-heat-fill");
  const hudHeatVal = document.getElementById("hud-heat-val");
  const hudEnergyFill = document.getElementById("hud-energy-fill");
  const hudEnergyVal = document.getElementById("hud-energy-val");
  const hudProgressFill = document.getElementById("hud-progress-fill");
  const hudProgressVal = document.getElementById("hud-progress-val");

  const barometerPanel = document.getElementById("barometer-panel");
  const objectivesPanel = document.getElementById("objectives-panel");
  const objectivesTitle = document.getElementById("objectives-title");
  const objectivesList = document.getElementById("objectives-list");
  const baroPressure = document.getElementById("baro-pressure");
  const baroAltitude = document.getElementById("baro-altitude");
  const baroTargetElev = document.getElementById("baro-target-elev");
  const baroTargetPress = document.getElementById("baro-target-press");
  const baroNode = document.getElementById("baro-node");
  const baroZone = document.getElementById("baro-zone");
  const tideRow = document.getElementById("tide-row");
  const baroTide = document.getElementById("baro-tide");
  const tideBanner = document.getElementById("tide-banner");
  const tideBannerDir = document.getElementById("tide-banner-dir");
  const tideBannerMsg = document.getElementById("tide-banner-msg");
  const windBanner = document.getElementById("wind-banner");
  const windBannerLabel = document.getElementById("wind-banner-label");
  const windBannerMsg = document.getElementById("wind-banner-msg");
  const gaugeNeedle = document.getElementById("gauge-needle");
  const gaugeArc = document.getElementById("gauge-arc");
  const tubeFluid = document.getElementById("tube-fluid");
  const tubeTempEl = document.getElementById("tube-temp");
  const tubeDeltaEl = document.getElementById("tube-delta");
  const tubeStatusEl = document.getElementById("tube-status");

  const controlsBar = document.getElementById("controls-bar");
  const ctrlHeat = document.getElementById("ctrl-heat");
  const ctrlCool = document.getElementById("ctrl-cool");
  const ctrlConfirm = document.getElementById("ctrl-confirm");
  const ctrlPause = document.getElementById("ctrl-pause");
  const ctrlRestart = document.getElementById("ctrl-restart");
  const ctrlFeedback = document.getElementById("ctrl-feedback");

  const pauseModal = document.getElementById("pause-modal");
  const btnResume = document.getElementById("btn-resume");
  const btnRestartPause = document.getElementById("btn-restart-pause");
  const btnMenuPause = document.getElementById("btn-menu-pause");

  const completeModal = document.getElementById("complete-modal");
  const completeTitle = document.getElementById("complete-title");
  const completeSubtitle = document.getElementById("complete-subtitle");
  const completeScore = document.getElementById("complete-score");
  const completeMeasurements = document.getElementById("complete-measurements");
  const completeTime = document.getElementById("complete-time");
  const completeGrade = document.getElementById("complete-grade");
  const completeUnlock = document.getElementById("complete-unlock");
  const btnNextLevel = document.getElementById("btn-next-level");
  const btnReplayLevel = document.getElementById("btn-replay-level");
  const btnMenuComplete = document.getElementById("btn-menu-complete");
  const levelCard2 = document.getElementById("level-card-2");
  const level2Meta = document.getElementById("level-2-meta");
  const levelCard3 = document.getElementById("level-card-3");
  const level3Meta = document.getElementById("level-3-meta");

  const gameoverModal = document.getElementById("gameover-modal");
  const gameoverReason = document.getElementById("gameover-reason");
  const gameoverScore = document.getElementById("gameover-score");
  const gameoverMeasurements = document.getElementById("gameover-measurements");
  const btnRetry = document.getElementById("btn-retry");
  const btnMenuGameover = document.getElementById("btn-menu-gameover");

  const mainMenu = document.getElementById("main-menu");
  const instructionsModal = document.getElementById("instructions-modal");
  const btnPlay = document.getElementById("btn-play");
  const btnInstructions = document.getElementById("btn-instructions");
  const btnBack = document.getElementById("btn-back");
  const btnMenu = document.getElementById("btn-menu");
  const levelCards = document.querySelectorAll(".level-card");

  const SAVE_KEY = "glyph_hypsometer_save_v1";

  const state = {
    mode: "menu",
    paused: false,
    level2Unlocked: false,
    level3Unlocked: false,
    completedLevels: {},
    bestScores: {},
    selectedLevel: 1,
    maxElevation: 100,
    width: 0,
    height: 0,
    dpr: 1,
    elevation: 0,
    glyphs: 0,
    pointerX: 0,
    pointerY: 0,
    pointerActive: false,
    hoveredNodeIndex: -1,
    activeNodeIndex: -1,
    discoveredNodes: new Set(),
    nodes: [],           // Predefined measurement nodes for current level
    score: 0,
    energy: 100,         // 0..100 %
    levelTime: 0,        // seconds spent in current level
    attempts: 0,         // total confirmation attempts
    tubeTemp: 20,        // °C (-10 to 80)
    pressureOffset: 0,   // hPa offset caused by heating/cooling
    tideOffset: 0,       // hPa offset caused by Level 2 tide reversal
    tideDirection: 1,    // 1 = flood (rising), -1 = ebb (falling)
    tideTimer: 0,        // seconds elapsed in current tide interval
    windTimer: 0,        // cycle timer for desert wind gusts
    windState: "calm",   // "calm" | "warning" | "active"
    windOffset: 0,       // hPa offset from desert wind gusts
    keys: {
      heat: false,
      cool: false,
    },
    elapsed: 0,
    lastTime: 0,
    dust: [],
  };

  // Ancient glyph definitions (relative positions on the monolith face)
  const GLYPHS = [
    { relY: 0.22, kind: "diamond", phase: 0.0, color: "#5ee7d2" },
    { relY: 0.36, kind: "eye", phase: 1.4, color: "#ffd27a" },
    { relY: 0.50, kind: "chevron", phase: 2.6, color: "#5ee7d2" },
    { relY: 0.64, kind: "trident", phase: 3.9, color: "#ffd27a" },
    { relY: 0.78, kind: "circle", phase: 5.1, color: "#5ee7d2" },
  ];

  function createDustMotes(count) {
    const motes = [];
    for (let i = 0; i < count; i++) {
      motes.push({
        x: Math.random(),
        y: Math.random(),
        size: 1 + Math.random() * 2.2,
        speedX: 0.008 + Math.random() * 0.018,
        speedY: -0.002 + Math.random() * 0.004,
        alpha: 0.15 + Math.random() * 0.4,
        wobble: Math.random() * Math.PI * 2,
      });
    }
    return motes;
  }

  function resize() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = window.innerWidth;
    state.height = window.innerHeight;

    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    canvas.style.width = `${state.width}px`;
    canvas.style.height = `${state.height}px`;

    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  function getMonolithMetrics(w, h) {
    const monoW = Math.min(200, Math.max(130, w * 0.16));
    const monoTop = h * 0.11;
    const monoBottom = h * 0.89;
    const monoH = monoBottom - monoTop;
    const cx = w * 0.5;
    const left = cx - monoW / 2;
    const right = cx + monoW / 2;
    const scaleTop = monoTop + 56;
    const scaleBottom = monoBottom - 44;
    const scaleX = right + 18;
    return { monoW, monoTop, monoBottom, monoH, cx, left, right, scaleTop, scaleBottom, scaleX };
  }

  function elevationToPressure(elevMeters) {
    // Barometric formula approximation around sea level
    return 1013.25 * Math.pow(1 - (2.25577e-5 * elevMeters), 5.25588);
  }

  function getAirZone(ratio) {
    if (ratio < 0.25) return "BASE";
    if (ratio < 0.55) return "LOW RIDGE";
    if (ratio < 0.82) return "HIGH TIER";
    return "APEX AIR";
  }

  function renderObjectives() {
    if (!objectivesList) return;
    objectivesTitle.textContent = `LEVEL ${state.selectedLevel} OBJECTIVES`;
    const tol = state.selectedLevel === 1 ? 1.5 : 1.2;

    objectivesList.innerHTML = "";
    state.nodes.forEach((node, idx) => {
      const isLocked = state.discoveredNodes.has(idx);
      const isActive = idx === state.activeNodeIndex;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "obj-item" + (isLocked ? " locked" : isActive ? " active" : "");

      const statusText = isLocked ? "LOCKED" : isActive ? "ACTIVE" : "PENDING";
      const nodeTol = node.tolerance || tol;
      const challengeTag = node.challenge ? ` · ${node.challenge}` : "";
      btn.innerHTML = `
        <span class="obj-main">
          <span class="obj-title">${node.id} · ${node.targetElevation} m${challengeTag}</span>
          <span class="obj-meta">${node.targetPressure.toFixed(1)} hPa (±${nodeTol.toFixed(1)})</span>
        </span>
        <span class="obj-badge">${statusText}</span>
      `;

      btn.addEventListener("click", () => {
        if (state.mode !== "playing" || state.paused) return;
        state.activeNodeIndex = idx;
        state.elevation = node.targetElevation;
        setFeedback(`TARGET ${node.id}: ${node.targetPressure.toFixed(1)} hPa (±${nodeTol.toFixed(1)})`);
        updateHUD();
      });

      objectivesList.appendChild(btn);
    });
  }

  function buildLevelNodes(maxElev) {
    // Level 1: even beginner targets
    if (state.selectedLevel === 1) {
      const fractions = [0.20, 0.40, 0.60, 0.80, 1.00];
      return GLYPHS.map((g, idx) => {
        const targetElev = Math.round(maxElev * fractions[idx]);
        return {
          id: `N-${idx + 1}`,
          relY: g.relY,
          targetElevation: targetElev,
          targetPressure: elevationToPressure(targetElev),
          tolerance: 1.5,
          challenge: "",
        };
      });
    }

    // Level 2: distinct targets, varied acceptable ranges, and tide/wind challenges
    if (state.selectedLevel === 2) {
      const specs = [
        { frac: 0.18, tol: 1.4, challenge: "Flood Tide" },
        { frac: 0.38, tol: 1.2, challenge: "Ebb Tide" },
        { frac: 0.56, tol: 1.1, challenge: "Wind Gust" },
        { frac: 0.78, tol: 1.0, challenge: "Peak Shift" },
        { frac: 0.96, tol: 0.9, challenge: "Storm Front" },
      ];
      return GLYPHS.map((g, idx) => {
        const s = specs[idx];
        const targetElev = Math.round(maxElev * s.frac);
        return {
          id: `N-${idx + 1}`,
          relY: g.relY,
          targetElevation: targetElev,
          targetPressure: elevationToPressure(targetElev),
          tolerance: s.tol,
          challenge: s.challenge,
        };
      });
    }

    // Level 3: Apex Monolith Mastery — varied elevations, tighter tolerances, final challenges
    const specs = [
      { frac: 0.16, tol: 1.2, challenge: "High Draft" },
      { frac: 0.37, tol: 1.1, challenge: "Thermal Spike" },
      { frac: 0.58, tol: 1.0, challenge: "Ridge Shear" },
      { frac: 0.79, tol: 0.9, challenge: "Thin Air" },
      { frac: 0.98, tol: 0.8, challenge: "Apex Crown" },
    ];
    return GLYPHS.map((g, idx) => {
      const s = specs[idx];
      const targetElev = Math.round(maxElev * s.frac);
      return {
        id: `N-${idx + 1}`,
        relY: g.relY,
        targetElevation: targetElev,
        targetPressure: elevationToPressure(targetElev),
        tolerance: s.tol,
        challenge: s.challenge,
      };
    });
  }

  function updateBarometer() {
    const elev = Math.max(0, Math.min(state.maxElevation, state.elevation));
    const ratio = state.maxElevation > 0 ? elev / state.maxElevation : 0;
    const basePressure = elevationToPressure(elev);
    const pressure =
      basePressure + state.pressureOffset + state.tideOffset + state.windOffset;

    if (state.selectedLevel >= 2) {
      tideRow.classList.remove("hidden");
      tideBanner.classList.remove("hidden");
      const tideSign = state.tideOffset > 0.04 ? "+" : "";
      const arrow = state.tideDirection > 0 ? "↑" : "↓";
      baroTide.textContent = `${tideSign}${state.tideOffset.toFixed(1)} hPa ${arrow}`;

      const tideInterval = state.selectedLevel === 3 ? 9 : 10;
      const remaining = Math.max(0, tideInterval - state.tideTimer);
      const isWarning = remaining <= 2.5;
      tideBanner.classList.toggle("ebb", state.tideDirection < 0 && !isWarning);
      tideBanner.classList.toggle("warning", isWarning);

      if (isWarning) {
        const nextName = state.tideDirection > 0 ? "EBB" : "FLOOD";
        tideBannerDir.textContent = "⚠ TIDE REVERSING";
        tideBannerMsg.textContent = `Switching to ${nextName} in ${remaining.toFixed(1)}s`;
      } else if (state.tideDirection > 0) {
        tideBannerDir.textContent = "▲ FLOOD TIDE";
        tideBannerMsg.textContent = `Pressure rising · ${Math.ceil(remaining)}s`;
      } else {
        tideBannerDir.textContent = "▼ EBB TIDE";
        tideBannerMsg.textContent = `Pressure falling · ${Math.ceil(remaining)}s`;
      }
    } else {
      tideRow.classList.add("hidden");
      tideBanner.classList.add("hidden");
    }

    // Desert wind visual indicator (Levels 2 & 3)
    if (state.selectedLevel >= 2 && state.windState !== "calm") {
      windBanner.classList.remove("hidden");
      windBanner.classList.toggle("warning", state.windState === "warning");
      windBanner.classList.toggle("active", state.windState === "active");
      if (state.windState === "warning") {
        windBannerLabel.textContent = "⚠ WIND GUST INCOMING";
        windBannerMsg.textContent = "Prepare to stabilize pressure";
      } else {
        const wSign = state.windOffset > 0.04 ? "+" : "";
        windBannerLabel.textContent = "≈ DESERT WIND ACTIVE";
        windBannerMsg.textContent = `${wSign}${state.windOffset.toFixed(1)} hPa`;
      }
    } else {
      windBanner.classList.add("hidden");
    }

    baroPressure.textContent = pressure.toFixed(1);
    baroAltitude.textContent = `${Math.round(elev)} m`;
    baroZone.textContent = getAirZone(ratio);

    const activeNode =
      state.activeNodeIndex >= 0 ? state.nodes[state.activeNodeIndex] : null;
    if (activeNode) {
      baroNode.textContent = activeNode.id;
      baroTargetElev.textContent = `${activeNode.targetElevation} m`;
      baroTargetPress.textContent = `${activeNode.targetPressure.toFixed(1)} hPa`;
    } else {
      baroNode.textContent = "—";
      baroTargetElev.textContent = "—";
      baroTargetPress.textContent = "—";
    }

    const pressureRatio = Math.max(0, Math.min(1, (pressure - 970) / 70));
    const angle = -70 + pressureRatio * 140;
    gaugeNeedle.setAttribute("transform", `rotate(${angle.toFixed(1)} 90 92)`);
    gaugeArc.style.strokeDashoffset = `${Math.round(220 * (1 - pressureRatio))}`;

    // Update barometric tube visual
    const tempRatio = (state.tubeTemp + 10) / 90; // 0..1 across -10..80°C
    const fluidPct = Math.max(6, Math.min(96, 8 + tempRatio * 88));
    tubeFluid.style.height = `${fluidPct.toFixed(1)}%`;
    tubeTempEl.textContent = `${Math.round(state.tubeTemp)}°C`;

    const sign = state.pressureOffset > 0.04 ? "+" : "";
    tubeDeltaEl.textContent = `${sign}${state.pressureOffset.toFixed(1)} hPa`;

    if (state.keys.heat && !state.keys.cool) {
      tubeStatusEl.textContent = "HEATING";
      tubeStatusEl.className = "tube-status heating";
    } else if (state.keys.cool && !state.keys.heat) {
      tubeStatusEl.textContent = "COOLING";
      tubeStatusEl.className = "tube-status cooling";
    } else {
      tubeStatusEl.textContent = "STABLE";
      tubeStatusEl.className = "tube-status";
    }
  }

  function updateHUD() {
    const pressure =
      elevationToPressure(state.elevation) +
      state.pressureOffset +
      state.tideOffset +
      state.windOffset;
    const activeNode =
      state.activeNodeIndex >= 0 ? state.nodes[state.activeNodeIndex] : null;
    const totalNodes = state.nodes.length || GLYPHS.length;
    const doneNodes = state.discoveredNodes.size;

    hudElevation.textContent = `${Math.round(state.elevation)} m`;
    hudTarget.textContent = activeNode ? `${activeNode.targetElevation} m` : "—";
    hudPressure.textContent = `${pressure.toFixed(1)} hPa`;
    hudScore.textContent = `${state.score}`;
    hudGlyphs.textContent = `${state.glyphs}`;
    hudLevel.textContent = `${state.selectedLevel}`;

    // Game state badge
    if (doneNodes >= totalNodes && totalNodes > 0) {
      hudState.textContent = "COMPLETE";
    } else if (state.activeNodeIndex >= 0 && state.discoveredNodes.has(state.activeNodeIndex)) {
      hudState.textContent = "LOCKED";
    } else {
      hudState.textContent = "CALIBRATING";
    }

    // Heat, energy, and measurement progress bars
    const heatPct = Math.max(0, Math.min(100, ((state.tubeTemp + 10) / 90) * 100));
    hudHeatFill.style.width = `${heatPct.toFixed(1)}%`;
    hudHeatVal.textContent = `${Math.round(state.tubeTemp)}°C`;

    const energyPct = Math.max(0, Math.min(100, state.energy));
    hudEnergyFill.style.width = `${energyPct.toFixed(1)}%`;
    hudEnergyVal.textContent = `${Math.round(energyPct)}%`;

    const progressPct = totalNodes > 0 ? (doneNodes / totalNodes) * 100 : 0;
    hudProgressFill.style.width = `${progressPct.toFixed(1)}%`;
    hudProgressVal.textContent = `${doneNodes} / ${totalNodes}`;

    renderObjectives();
    updateBarometer();
  }

  function setFeedback(msg) {
    ctrlFeedback.textContent = msg;
  }

  function showMenu() {
    state.mode = "menu";
    state.paused = false;
    state.keys.heat = false;
    state.keys.cool = false;
    mainMenu.classList.remove("hidden");
    instructionsModal.classList.add("hidden");
    pauseModal.classList.add("hidden");
    completeModal.classList.add("hidden");
    gameoverModal.classList.add("hidden");
    hud.classList.add("hidden");
    barometerPanel.classList.add("hidden");
    objectivesPanel.classList.add("hidden");
    tideBanner.classList.add("hidden");
    windBanner.classList.add("hidden");
    controlsBar.classList.add("hidden");
  }

  function showInstructions() {
    mainMenu.classList.add("hidden");
    instructionsModal.classList.remove("hidden");
  }

  function togglePause() {
    if (state.mode !== "playing") return;
    state.paused = !state.paused;
    if (state.paused) {
      state.keys.heat = false;
      state.keys.cool = false;
      pauseModal.classList.remove("hidden");
      setFeedback("PAUSED");
    } else {
      pauseModal.classList.add("hidden");
      setFeedback("");
    }
  }

  function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = Math.floor(totalSeconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  function saveProgress() {
    try {
      const payload = {
        level2Unlocked: state.level2Unlocked,
        level3Unlocked: state.level3Unlocked,
        completedLevels: state.completedLevels,
        bestScores: state.bestScores,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors (e.g., private browsing quota)
    }
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data && typeof data === "object") {
        state.level2Unlocked = Boolean(data.level2Unlocked);
        state.level3Unlocked = Boolean(data.level3Unlocked);
        if (data.completedLevels && typeof data.completedLevels === "object") {
          state.completedLevels = data.completedLevels;
        }
        if (data.bestScores && typeof data.bestScores === "object") {
          state.bestScores = data.bestScores;
        }
      }
    } catch {
      // Ignore malformed save data
    }
  }

  function syncLevelUnlockUI() {
    if (levelCard2 && level2Meta) {
      if (state.level2Unlocked) {
        levelCard2.classList.remove("locked");
        levelCard2.removeAttribute("aria-disabled");
        level2Meta.textContent = state.completedLevels[2] ? "0 – 200 m · ✓" : "0 – 200 m";
      } else {
        levelCard2.classList.add("locked");
        levelCard2.setAttribute("aria-disabled", "true");
        level2Meta.textContent = "Locked · Complete I";
      }
    }

    if (levelCard3 && level3Meta) {
      if (state.level3Unlocked) {
        levelCard3.classList.remove("locked");
        levelCard3.removeAttribute("aria-disabled");
        level3Meta.textContent = state.completedLevels[3] ? "0 – 300 m · ✓" : "0 – 300 m";
      } else {
        levelCard3.classList.add("locked");
        levelCard3.setAttribute("aria-disabled", "true");
        level3Meta.textContent = "Locked · Complete II";
      }
    }
  }

  function triggerGameOver(reason) {
    state.keys.heat = false;
    state.keys.cool = false;
    const totalNodes = state.nodes.length || GLYPHS.length;
    gameoverReason.textContent = reason;
    gameoverScore.textContent = `${state.score}`;
    gameoverMeasurements.textContent = `${state.discoveredNodes.size} / ${totalNodes}`;
    hudState.textContent = "GAME OVER";
    gameoverModal.classList.remove("hidden");
  }

  function showLevelComplete() {
    state.keys.heat = false;
    state.keys.cool = false;
    const totalNodes = state.nodes.length || GLYPHS.length;
    const doneNodes = state.discoveredNodes.size;
    const accuracy = state.attempts > 0 ? Math.min(1, doneNodes / state.attempts) : 1;

    // Mark level completed and track best score
    state.completedLevels[state.selectedLevel] = true;
    const prevBest = state.bestScores[state.selectedLevel] || 0;
    if (state.score > prevBest) {
      state.bestScores[state.selectedLevel] = state.score;
    }

    // Sequential progression: Level 1 unlocks 2; Level 2 unlocks 3
    let unlockMsg = "";
    if (state.selectedLevel === 1 && !state.level2Unlocked) {
      state.level2Unlocked = true;
      unlockMsg = "★ LEVEL II · WINDSWEPT TIER UNLOCKED!";
    } else if (state.selectedLevel === 2 && !state.level3Unlocked) {
      state.level3Unlocked = true;
      unlockMsg = "★ LEVEL III · APEX MONOLITH UNLOCKED!";
    }
    syncLevelUnlockUI();
    saveProgress();

    let grade = "B · STEADY";
    if (accuracy >= 0.85 && state.levelTime <= 60) {
      grade = "S · MASTER";
    } else if (accuracy >= 0.65 || state.levelTime <= 90) {
      grade = "A · SKILLED";
    }

    if (state.selectedLevel === 3) {
      completeTitle.textContent = "FINAL VICTORY";
      completeSubtitle.textContent =
        "You have calibrated all 3 sandstone monolith tiers and achieved Monolith Mastery.";
      completeUnlock.textContent =
        "★ ALL MONOLITH TIERS COMPLETE — MASTER HYPSOMETRIST";
      completeUnlock.classList.remove("hidden");
    } else {
      completeTitle.textContent = `LEVEL ${state.selectedLevel} COMPLETE`;
      completeSubtitle.textContent =
        "All sandstone monolith nodes have been locked.";
      completeUnlock.textContent = unlockMsg;
      if (unlockMsg) {
        completeUnlock.classList.remove("hidden");
      } else {
        completeUnlock.classList.add("hidden");
      }
    }

    completeScore.textContent = `${state.score} (Best: ${state.bestScores[state.selectedLevel]})`;
    completeMeasurements.textContent = `${doneNodes} / ${totalNodes}`;
    completeTime.textContent = formatTime(state.levelTime);
    completeGrade.textContent = grade;

    if (state.selectedLevel >= 3) {
      btnNextLevel.classList.add("hidden");
    } else {
      btnNextLevel.classList.remove("hidden");
    }

    completeModal.classList.remove("hidden");
  }

  function confirmMeasurement() {
    if (state.mode !== "playing" || state.paused) return;
    const activeNode =
      state.activeNodeIndex >= 0 ? state.nodes[state.activeNodeIndex] : null;
    if (!activeNode) return;

    if (state.discoveredNodes.has(state.activeNodeIndex)) {
      setFeedback(`${activeNode.id} ALREADY LOCKED`);
      return;
    }

    state.attempts += 1;
    const currentPressure =
      elevationToPressure(state.elevation) +
      state.pressureOffset +
      state.tideOffset +
      state.windOffset;
    const diff = currentPressure - activeNode.targetPressure;

    const tolerance = activeNode.tolerance || (state.selectedLevel === 1 ? 1.5 : 1.2);
    if (Math.abs(diff) <= tolerance) {
      state.discoveredNodes.add(state.activeNodeIndex);
      state.glyphs = state.discoveredNodes.size;
      state.score += 200;

      // Advance to the next unlocked objective if one remains
      const nextIdx = state.nodes.findIndex((_, i) => !state.discoveredNodes.has(i));
      if (nextIdx >= 0) {
        state.activeNodeIndex = nextIdx;
        state.elevation = state.nodes[nextIdx].targetElevation;
        setFeedback(`${activeNode.id} LOCKED +200 → NEXT ${state.nodes[nextIdx].id}`);
      } else {
        setFeedback(`LEVEL ${state.selectedLevel} COMPLETE! SCORE ${state.score}`);
        showLevelComplete();
      }
      updateHUD();
    } else {
      const hint = diff < 0 ? "HEAT (W/↑)" : "COOL (S/↓)";
      setFeedback(`OFF BY ${Math.abs(diff).toFixed(1)} hPa — ${hint}`);
    }
  }

  function startGame() {
    state.mode = "playing";
    state.paused = false;
    state.elevation = 0;
    state.glyphs = 0;
    state.score = 0;
    state.energy = 100;
    state.levelTime = 0;
    state.attempts = 0;
    state.nodes = buildLevelNodes(state.maxElevation);
    state.activeNodeIndex = 0;
    state.hoveredNodeIndex = -1;
    state.discoveredNodes.clear();
    state.tubeTemp = 20;
    state.pressureOffset = 0;
    state.tideOffset = 0;
    state.tideDirection = 1;
    state.tideTimer = 0;
    state.windTimer = 0;
    state.windState = "calm";
    state.windOffset = 0;
    state.keys.heat = false;
    state.keys.cool = false;
    mainMenu.classList.add("hidden");
    instructionsModal.classList.add("hidden");
    pauseModal.classList.add("hidden");
    completeModal.classList.add("hidden");
    gameoverModal.classList.add("hidden");
    hud.classList.remove("hidden");
    barometerPanel.classList.remove("hidden");
    objectivesPanel.classList.remove("hidden");
    controlsBar.classList.remove("hidden");
    if (state.selectedLevel === 1) {
      setFeedback("LEVEL 1: Match N-1 pressure (±1.5 hPa)");
    } else if (state.selectedLevel === 2) {
      setFeedback("LEVEL 2: Tide Reversal — compensate for shifting pressure");
    } else if (state.selectedLevel === 3) {
      setFeedback("LEVEL 3: Monolith Mastery — stabilize wind & precision targets");
    } else {
      setFeedback("");
    }
    updateHUD();
  }

  function bindMenuEvents() {
    btnPlay.addEventListener("click", startGame);
    btnInstructions.addEventListener("click", showInstructions);
    btnBack.addEventListener("click", showMenu);
    btnMenu.addEventListener("click", showMenu);

    levelCards.forEach((card) => {
      card.addEventListener("click", () => {
        const lvl = Number(card.dataset.level) || 1;
        if (lvl === 2 && !state.level2Unlocked) return;
        if (lvl === 3 && !state.level3Unlocked) return;
        levelCards.forEach((c) => c.classList.remove("active"));
        card.classList.add("active");
        state.selectedLevel = lvl;
        state.maxElevation = Number(card.dataset.max) || 100;
        updateHUD();
      });
    });

    canvas.addEventListener("mousemove", (e) => {
      if (state.mode !== "playing") return;
      const rect = canvas.getBoundingClientRect();
      state.pointerX = e.clientX - rect.left;
      state.pointerY = e.clientY - rect.top;
      state.pointerActive = true;

      const m = getMonolithMetrics(state.width, state.height);
      const clampedY = Math.max(m.scaleTop, Math.min(m.scaleBottom, state.pointerY));
      const ratio = (m.scaleBottom - clampedY) / (m.scaleBottom - m.scaleTop);
      state.elevation = ratio * state.maxElevation;

      // Check hover on glowing measurement nodes
      state.hoveredNodeIndex = -1;
      GLYPHS.forEach((g, idx) => {
        const gy = m.monoTop + m.monoH * g.relY;
        const dist = Math.hypot(state.pointerX - m.cx, state.pointerY - gy);
        if (dist <= 30) {
          state.hoveredNodeIndex = idx;
        }
      });

      updateHUD();
    });

    canvas.addEventListener("mouseleave", () => {
      state.pointerActive = false;
      state.hoveredNodeIndex = -1;
    });

    canvas.addEventListener("click", () => {
      if (state.mode !== "playing" || state.hoveredNodeIndex < 0) return;
      state.activeNodeIndex = state.hoveredNodeIndex;
      const node = state.nodes[state.activeNodeIndex];
      if (node) {
        state.elevation = node.targetElevation;
      }
      updateHUD();
    });

    // Keyboard controls for barometric tube, confirm, pause, and restart
    window.addEventListener("keydown", (e) => {
      if (state.mode !== "playing") return;

      if (e.key === "p" || e.key === "P" || e.key === "Escape") {
        e.preventDefault();
        togglePause();
        return;
      }

      if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        startGame();
        setFeedback("RESTARTED");
        return;
      }

      if (state.paused) return;

      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        confirmMeasurement();
      } else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W" || e.key === "+" || e.key === "=") {
        e.preventDefault();
        state.keys.heat = true;
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S" || e.key === "-") {
        e.preventDefault();
        state.keys.cool = true;
      }
    });

    window.addEventListener("keyup", (e) => {
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W" || e.key === "+" || e.key === "=") {
        state.keys.heat = false;
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S" || e.key === "-") {
        state.keys.cool = false;
      }
    });

    // Mouse / touch controls for on-screen control indicators
    const bindHold = (el, keyName) => {
      const start = (ev) => {
        ev.preventDefault();
        if (state.mode === "playing" && !state.paused) state.keys[keyName] = true;
      };
      const stop = () => {
        state.keys[keyName] = false;
      };
      el.addEventListener("mousedown", start);
      el.addEventListener("touchstart", start, { passive: false });
      window.addEventListener("mouseup", stop);
      window.addEventListener("touchend", stop);
      el.addEventListener("mouseleave", stop);
    };

    bindHold(ctrlHeat, "heat");
    bindHold(ctrlCool, "cool");
    ctrlConfirm.addEventListener("click", confirmMeasurement);
    ctrlPause.addEventListener("click", togglePause);
    ctrlRestart.addEventListener("click", () => {
      startGame();
      setFeedback("RESTARTED");
    });

    btnResume.addEventListener("click", togglePause);
    btnRestartPause.addEventListener("click", () => {
      startGame();
      setFeedback("RESTARTED");
    });
    btnMenuPause.addEventListener("click", showMenu);

    btnNextLevel.addEventListener("click", () => {
      if (state.selectedLevel < 3) {
        state.selectedLevel += 1;
        state.maxElevation = state.selectedLevel * 100;
        levelCards.forEach((c) => {
          c.classList.toggle("active", Number(c.dataset.level) === state.selectedLevel);
        });
      }
      startGame();
    });

    btnReplayLevel.addEventListener("click", startGame);
    btnMenuComplete.addEventListener("click", showMenu);
    btnRetry.addEventListener("click", startGame);
    btnMenuGameover.addEventListener("click", showMenu);
  }

  function update(dt) {
    state.elapsed += dt;

    // Barometric tube heating & cooling simulation
    if (
      state.mode === "playing" &&
      !state.paused &&
      completeModal.classList.contains("hidden") &&
      gameoverModal.classList.contains("hidden")
    ) {
      state.levelTime += dt;

      // Levels 2 & 3: Alternating Flood (rising) and Ebb (falling) tide intervals
      if (state.selectedLevel >= 2) {
        const TIDE_INTERVAL = state.selectedLevel === 3 ? 9 : 10;
        const tideRate = state.selectedLevel === 3 ? 0.50 : 0.45;
        const tideCap = state.selectedLevel === 3 ? 2.8 : 2.5;
        state.tideTimer += dt;
        if (state.tideTimer >= TIDE_INTERVAL) {
          state.tideTimer = 0;
          state.tideDirection *= -1;
          setFeedback(
            state.tideDirection > 0
              ? "TIDE SHIFT → FLOOD (RISING)"
              : "TIDE SHIFT → EBB (FALLING)"
          );
        }
        state.tideOffset += state.tideDirection * tideRate * dt;
        state.tideOffset = Math.max(-tideCap, Math.min(tideCap, state.tideOffset));
      } else {
        state.tideOffset = 0;
        state.tideDirection = 1;
        state.tideTimer = 0;
      }

      // Levels 2 & 3: Manageable desert wind gust cycle (calm -> warning -> active)
      if (state.selectedLevel >= 2) {
        const cycleLen = state.selectedLevel === 3 ? 12 : 14;
        const warnAt = cycleLen - 6;
        const activeAt = cycleLen - 4;
        state.windTimer = (state.windTimer + dt) % cycleLen;
        if (state.windTimer >= warnAt && state.windTimer < activeAt) {
          state.windState = "warning";
          state.windOffset *= 0.92;
        } else if (state.windTimer >= activeAt) {
          state.windState = "active";
          const strength = state.selectedLevel === 3 ? 1.5 : 1.0;
          state.windOffset = Math.sin(state.elapsed * 3.0) * strength;
        } else {
          state.windState = "calm";
          state.windOffset *= 0.9;
        }
      } else {
        state.windState = "calm";
        state.windOffset = 0;
      }

      const rate = 28; // °C per second
      let changed = state.selectedLevel >= 2;
      if (state.keys.heat && !state.keys.cool && state.energy > 0) {
        state.tubeTemp = Math.min(80, state.tubeTemp + rate * dt);
        state.energy = Math.max(0, state.energy - 14 * dt);
        changed = true;
      } else if (state.keys.cool && !state.keys.heat && state.energy > 0) {
        state.tubeTemp = Math.max(-10, state.tubeTemp - rate * dt);
        state.energy = Math.max(0, state.energy - 14 * dt);
        changed = true;
      } else if (state.energy < 100) {
        state.energy = Math.min(100, state.energy + 10 * dt);
        changed = true;
      }

      if (state.energy <= 0 && (state.keys.heat || state.keys.cool)) {
        triggerGameOver("Energy depleted before all measurements were locked.");
        return;
      }

      if (changed) {
        // 0.35 hPa per °C away from 20°C baseline
        state.pressureOffset = (state.tubeTemp - 20) * 0.35;

        // Check if active measurement node pressure requirement is matched
        const activeNode =
          state.activeNodeIndex >= 0 ? state.nodes[state.activeNodeIndex] : null;
        if (activeNode && !state.discoveredNodes.has(state.activeNodeIndex)) {
          const currentPressure =
            elevationToPressure(state.elevation) +
            state.pressureOffset +
            state.tideOffset +
            state.windOffset;
          if (Math.abs(currentPressure - activeNode.targetPressure) <= 0.8) {
            state.discoveredNodes.add(state.activeNodeIndex);
            state.glyphs = state.discoveredNodes.size;
            state.score += 200;
          }
        }

        updateHUD();
      } else if (tubeStatusEl.textContent !== "STABLE") {
        updateBarometer();
      }
    }

    for (const mote of state.dust) {
      mote.x += mote.speedX * dt;
      mote.y += (mote.speedY + Math.sin(state.elapsed * 0.8 + mote.wobble) * 0.004) * dt;
      if (mote.x > 1.05) mote.x = -0.05;
      if (mote.y < -0.05) mote.y = 1.05;
      if (mote.y > 1.05) mote.y = -0.05;
    }
  }

  // ---- Environment Layers ----

  function drawSky(w, h) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.82);
    if (state.selectedLevel === 3) {
      // Advanced Level 3 twilight-crimson mastery atmosphere
      skyGrad.addColorStop(0.0, "#120c1e");
      skyGrad.addColorStop(0.32, "#351a38");
      skyGrad.addColorStop(0.62, "#873d2c");
      skyGrad.addColorStop(0.85, "#c9743f");
      skyGrad.addColorStop(1.0, "#edb46a");
    } else {
      skyGrad.addColorStop(0.0, "#1d1424");
      skyGrad.addColorStop(0.28, "#4b2630");
      skyGrad.addColorStop(0.58, "#a85636");
      skyGrad.addColorStop(0.82, "#df964f");
      skyGrad.addColorStop(1.0, "#f5c97a");
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle upper stars
    ctx.fillStyle = "rgba(255, 240, 210, 0.55)";
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 197.3) % 100) / 100 * w;
      const sy = ((i * 73.1) % 34) / 100 * h;
      const r = (i % 3 === 0 ? 1.5 : 0.9);
      const twinkle = 0.5 + 0.5 * Math.sin(state.elapsed * 1.4 + i);
      ctx.globalAlpha = 0.25 + twinkle * 0.45;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Low desert sun and atmospheric halo
    const sunX = w * 0.68;
    const sunY = h * 0.56;
    const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, Math.max(w, h) * 0.36);
    halo.addColorStop(0.0, "rgba(255, 244, 200, 0.95)");
    halo.addColorStop(0.12, "rgba(255, 204, 120, 0.55)");
    halo.addColorStop(0.4, "rgba(220, 120, 62, 0.18)");
    halo.addColorStop(1.0, "rgba(220, 120, 62, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    ctx.beginPath();
    ctx.arc(sunX, sunY, Math.min(w, h) * 0.065, 0, Math.PI * 2);
    ctx.fillStyle = "#fff1c7";
    ctx.fill();
  }

  function drawMesas(w, h) {
    // Distant mesas
    ctx.fillStyle = "#7a3f2d";
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.64);
    ctx.lineTo(w * 0.08, h * 0.64);
    ctx.lineTo(w * 0.11, h * 0.56);
    ctx.lineTo(w * 0.22, h * 0.56);
    ctx.lineTo(w * 0.26, h * 0.66);
    ctx.lineTo(w * 0.38, h * 0.66);
    ctx.lineTo(w * 0.42, h * 0.60);
    ctx.lineTo(w * 0.58, h * 0.60);
    ctx.lineTo(w * 0.64, h * 0.67);
    ctx.lineTo(w * 0.78, h * 0.67);
    ctx.lineTo(w * 0.82, h * 0.55);
    ctx.lineTo(w * 0.94, h * 0.55);
    ctx.lineTo(w * 0.98, h * 0.63);
    ctx.lineTo(w, h * 0.63);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Haze band separating mesas from dunes
    const haze = ctx.createLinearGradient(0, h * 0.58, 0, h * 0.76);
    haze.addColorStop(0, "rgba(244, 185, 110, 0)");
    haze.addColorStop(0.6, "rgba(244, 185, 110, 0.22)");
    haze.addColorStop(1, "rgba(244, 185, 110, 0)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, h * 0.58, w, h * 0.18);
  }

  function drawDunes(w, h) {
    // Midground dunes
    const midGrad = ctx.createLinearGradient(0, h * 0.66, 0, h * 0.88);
    midGrad.addColorStop(0, "#b86b3a");
    midGrad.addColorStop(1, "#703c22");
    ctx.fillStyle = midGrad;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.74);
    ctx.bezierCurveTo(w * 0.2, h * 0.66, w * 0.35, h * 0.78, w * 0.55, h * 0.72);
    ctx.bezierCurveTo(w * 0.74, h * 0.66, w * 0.88, h * 0.76, w, h * 0.71);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Foreground dunes
    const foreGrad = ctx.createLinearGradient(0, h * 0.78, 0, h);
    foreGrad.addColorStop(0, "#8f4d29");
    foreGrad.addColorStop(0.45, "#592f1a");
    foreGrad.addColorStop(1, "#2a160c");
    ctx.fillStyle = foreGrad;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.85);
    ctx.bezierCurveTo(w * 0.18, h * 0.79, w * 0.34, h * 0.88, w * 0.5, h * 0.84);
    ctx.bezierCurveTo(w * 0.68, h * 0.8, w * 0.84, h * 0.89, w, h * 0.82);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  }

  function drawAncientRuins(w, h) {
    // Left stepped temple ruin silhouette
    ctx.fillStyle = "#522d1b";
    const lx = w * 0.12;
    const ly = h * 0.82;
    ctx.fillRect(lx, ly - 24, 140, 28);
    ctx.fillRect(lx + 18, ly - 50, 104, 26);
    ctx.fillRect(lx + 38, ly - 74, 64, 24);

    // Fluted/broken stone pillars on the left
    const pillars = [
      { x: w * 0.25, w: 22, h: 118, topSlant: 6 },
      { x: w * 0.29, w: 22, h: 86, topSlant: -10 },
      { x: w * 0.72, w: 24, h: 128, topSlant: -4 },
      { x: w * 0.76, w: 24, h: 128, topSlant: 0 },
      { x: w * 0.80, w: 22, h: 74, topSlant: 12 },
    ];

    for (const p of pillars) {
      const baseY = h * 0.86;
      const g = ctx.createLinearGradient(p.x, 0, p.x + p.w, 0);
      g.addColorStop(0, "#3a2013");
      g.addColorStop(0.65, "#6b3c23");
      g.addColorStop(1, "#a66238");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(p.x, baseY);
      ctx.lineTo(p.x, baseY - p.h + p.topSlant);
      ctx.lineTo(p.x + p.w, baseY - p.h);
      ctx.lineTo(p.x + p.w, baseY);
      ctx.closePath();
      ctx.fill();

      // Pillar base plinth
      ctx.fillStyle = "#3a2013";
      ctx.fillRect(p.x - 4, baseY - 10, p.w + 8, 12);
    }

    // Lintel resting on the two tall right pillars
    ctx.fillStyle = "#6e3e24";
    ctx.fillRect(w * 0.72 - 6, h * 0.86 - 142, w * 0.04 + 36, 16);
    ctx.fillStyle = "rgba(255, 206, 132, 0.35)";
    ctx.fillRect(w * 0.72 - 6, h * 0.86 - 142, w * 0.04 + 36, 3);
  }

  function drawGlyph(kind, cx, cy, size, color, glowAlpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur = 12 + glowAlpha * 14;
    ctx.globalAlpha = 0.58 + glowAlpha * 0.42;

    ctx.beginPath();
    switch (kind) {
      case "diamond":
        ctx.moveTo(0, -size);
        ctx.lineTo(size * 0.75, 0);
        ctx.lineTo(0, size);
        ctx.lineTo(-size * 0.75, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.2, 0, Math.PI * 2);
        ctx.fill();
        break;

      case "eye":
        ctx.moveTo(-size, 0);
        ctx.quadraticCurveTo(0, -size * 0.85, size, 0);
        ctx.quadraticCurveTo(0, size * 0.85, -size, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.28, 0, Math.PI * 2);
        ctx.stroke();
        break;

      case "chevron":
        ctx.moveTo(-size * 0.8, size * 0.3);
        ctx.lineTo(0, -size * 0.65);
        ctx.lineTo(size * 0.8, size * 0.3);
        ctx.moveTo(-size * 0.55, size * 0.75);
        ctx.lineTo(0, 0);
        ctx.lineTo(size * 0.55, size * 0.75);
        ctx.stroke();
        break;

      case "trident":
        ctx.moveTo(0, size);
        ctx.lineTo(0, -size * 0.85);
        ctx.moveTo(-size * 0.65, -size * 0.25);
        ctx.lineTo(-size * 0.65, size * 0.15);
        ctx.lineTo(size * 0.65, size * 0.15);
        ctx.lineTo(size * 0.65, -size * 0.25);
        ctx.stroke();
        break;

      case "circle":
        ctx.arc(0, 0, size * 0.78, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-size * 0.45, 0);
        ctx.lineTo(size * 0.45, 0);
        ctx.moveTo(0, -size * 0.45);
        ctx.lineTo(0, size * 0.45);
        ctx.stroke();
        break;
    }

    ctx.restore();
  }

  function drawMonolith(w, h) {
    const monoW = Math.min(200, Math.max(130, w * 0.16));
    const monoTop = h * 0.11;
    const monoBottom = h * 0.89;
    const monoH = monoBottom - monoTop;
    const cx = w * 0.5;
    const left = cx - monoW / 2;
    const right = cx + monoW / 2;

    // Ground pedestal / shadow
    ctx.fillStyle = "rgba(18, 8, 4, 0.5)";
    ctx.beginPath();
    ctx.ellipse(cx, monoBottom + 8, monoW * 0.92, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#4d2b19";
    ctx.fillRect(left - 24, monoBottom - 16, monoW + 48, 22);
    ctx.fillStyle = "#6e3e24";
    ctx.fillRect(left - 12, monoBottom - 30, monoW + 24, 14);

    // Main sandstone monolith body (slightly tapered obelisk)
    const bodyGrad = ctx.createLinearGradient(left, 0, right, 0);
    bodyGrad.addColorStop(0.0, "#472716");
    bodyGrad.addColorStop(0.18, "#6f3f24");
    bodyGrad.addColorStop(0.76, "#b46c3e");
    bodyGrad.addColorStop(0.95, "#e09d60");
    bodyGrad.addColorStop(1.0, "#f2c184");

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(left, monoBottom - 30);
    ctx.lineTo(left + 14, monoTop + 34);
    ctx.lineTo(cx, monoTop);
    ctx.lineTo(right - 14, monoTop + 34);
    ctx.lineTo(right, monoBottom - 30);
    ctx.closePath();
    ctx.fill();

    // Subtle horizontal stone strata lines
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(42, 20, 10, 0.35)";
    ctx.lineWidth = 1.5;
    for (let i = 1; i <= 11; i++) {
      const sy = monoTop + (monoH * i) / 12;
      ctx.beginPath();
      ctx.moveTo(left, sy);
      ctx.lineTo(right, sy + (i % 2 === 0 ? 3 : -2));
      ctx.stroke();

      // Thin sunlit highlight just below strata seam
      ctx.strokeStyle = "rgba(255, 222, 168, 0.14)";
      ctx.beginPath();
      ctx.moveTo(left, sy + 2);
      ctx.lineTo(right, sy + (i % 2 === 0 ? 5 : 0));
      ctx.stroke();
      ctx.strokeStyle = "rgba(42, 20, 10, 0.35)";
    }
    ctx.restore();

    // Beveled inner frame
    ctx.strokeStyle = "rgba(38, 19, 10, 0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left + 18, monoBottom - 44);
    ctx.lineTo(left + 26, monoTop + 48);
    ctx.lineTo(right - 26, monoTop + 48);
    ctx.lineTo(right - 18, monoBottom - 44);
    ctx.stroke();

    // Glowing ancient symbols carved down the center
    const glyphSize = Math.min(20, monoW * 0.12);
    for (const g of GLYPHS) {
      const gy = monoTop + monoH * g.relY;
      const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 2.1 + g.phase);
      drawGlyph(g.kind, cx, gy, glyphSize, g.color, pulse);
    }

    // Vertical elevation markings (hypsometer scale along the right edge)
    const scaleTop = monoTop + 56;
    const scaleBottom = monoBottom - 44;
    const scaleX = right + 18;
    const maxElevation = state.maxElevation;
    const step = maxElevation <= 100 ? 5 : 10;

    ctx.strokeStyle = "rgba(246, 225, 190, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(scaleX, scaleTop);
    ctx.lineTo(scaleX, scaleBottom);
    ctx.stroke();

    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    for (let m = 0; m <= maxElevation; m += step) {
      const t = m / maxElevation;
      const y = scaleBottom - t * (scaleBottom - scaleTop);
      const isMajor = m % 50 === 0 || (maxElevation <= 100 && m % 25 === 0);
      const tickLen = isMajor ? 14 : 6;

      ctx.strokeStyle = isMajor
        ? "rgba(255, 225, 175, 0.85)"
        : "rgba(246, 225, 190, 0.38)";
      ctx.lineWidth = isMajor ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(scaleX, y);
      ctx.lineTo(scaleX + tickLen, y);
      ctx.stroke();

      if (isMajor) {
        ctx.fillStyle = "rgba(255, 232, 195, 0.9)";
        ctx.fillText(`${m} m`, scaleX + tickLen + 6, y);
      }
    }
  }

  function drawAtmosphere(w, h) {
    // Diagonal warm sunbeams
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const beam = ctx.createLinearGradient(w * 0.72, 0, w * 0.32, h);
    beam.addColorStop(0, "rgba(255, 212, 140, 0.14)");
    beam.addColorStop(0.5, "rgba(255, 185, 100, 0.06)");
    beam.addColorStop(1, "rgba(255, 185, 100, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(w * 0.56, 0);
    ctx.lineTo(w * 0.88, 0);
    ctx.lineTo(w * 0.58, h);
    ctx.lineTo(w * 0.18, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Floating desert dust motes (calmer in Level 1 beginner environment)
    const dustLimit = state.selectedLevel === 1 ? 18 : state.dust.length;
    const windBoost = state.windState === "active" ? 3.5 : 1;
    for (let i = 0; i < dustLimit; i++) {
      const mote = state.dust[i];
      ctx.fillStyle = `rgba(255, 224, 170, ${mote.alpha})`;
      ctx.beginPath();
      if (windBoost > 1) {
        ctx.ellipse(mote.x * w, mote.y * h, mote.size * 5, mote.size * 0.7, 0, 0, Math.PI * 2);
      } else {
        ctx.arc(mote.x * w, mote.y * h, mote.size, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    // Diagonal wind streak lines during active gusts
    if (state.windState === "active") {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 214, 150, 0.28)";
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 12; i++) {
        const y = ((i * 97 + state.elapsed * 40) % h);
        const x = ((i * 230 + state.elapsed * 520) % (w + 180)) - 180;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 110 + (i % 3) * 30, y - 6);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Subtle dark vignette for depth
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.32,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.78
    );
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, "rgba(18, 8, 4, 0.45)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Apex aura around the monolith crown in Level 3
    if (state.selectedLevel === 3) {
      const m = getMonolithMetrics(w, h);
      const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 1.8);
      const aura = ctx.createRadialGradient(m.cx, m.monoTop + 20, 10, m.cx, m.monoTop + 20, 140 + pulse * 24);
      aura.addColorStop(0, "rgba(94, 231, 210, 0.22)");
      aura.addColorStop(0.5, "rgba(255, 198, 112, 0.08)");
      aura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function drawMeasurementInterface(w, h) {
    if (state.mode !== "playing") return;

    const m = getMonolithMetrics(w, h);
    const zonePad = 24;

    // 1. Highlighted measurement area framing the monolith face
    ctx.save();
    ctx.strokeStyle = "rgba(94, 231, 210, 0.32)";
    ctx.fillStyle = "rgba(94, 231, 210, 0.04)";
    ctx.lineWidth = 1.25;
    ctx.setLineDash([6, 6]);
    ctx.fillRect(m.left - zonePad, m.scaleTop, m.monoW + zonePad * 2, m.scaleBottom - m.scaleTop);
    ctx.strokeRect(m.left - zonePad, m.scaleTop, m.monoW + zonePad * 2, m.scaleBottom - m.scaleTop);
    ctx.setLineDash([]);

    // Corner brackets
    const b = 12;
    ctx.strokeStyle = "rgba(94, 231, 210, 0.85)";
    ctx.lineWidth = 2;
    const x1 = m.left - zonePad;
    const x2 = m.right + zonePad;
    const y1 = m.scaleTop;
    const y2 = m.scaleBottom;
    ctx.beginPath();
    ctx.moveTo(x1, y1 + b); ctx.lineTo(x1, y1); ctx.lineTo(x1 + b, y1);
    ctx.moveTo(x2 - b, y1); ctx.lineTo(x2, y1); ctx.lineTo(x2, y1 + b);
    ctx.moveTo(x1, y2 - b); ctx.lineTo(x1, y2); ctx.lineTo(x1 + b, y2);
    ctx.moveTo(x2 - b, y2); ctx.lineTo(x2, y2); ctx.lineTo(x2, y2 - b);
    ctx.stroke();

    // 2. Glowing measurement nodes aligned to each glyph
    GLYPHS.forEach((g, idx) => {
      const gy = m.monoTop + m.monoH * g.relY;
      const isHovered = idx === state.hoveredNodeIndex;
      const isActive = idx === state.activeNodeIndex;
      const isFound = state.discoveredNodes.has(idx);
      const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 3 + g.phase);

      const nodeRadius = isHovered || isActive ? 28 : 22;
      ctx.beginPath();
      ctx.arc(m.cx, gy, nodeRadius + pulse * 3, 0, Math.PI * 2);
      ctx.strokeStyle = isActive || isFound
        ? "rgba(94, 231, 210, 0.85)"
        : isHovered
          ? "rgba(255, 220, 140, 0.9)"
          : "rgba(94, 231, 210, 0.35)";
      ctx.lineWidth = isActive || isHovered ? 2.2 : 1.2;
      ctx.stroke();

      // Connector line to vertical hypsometer scale
      ctx.beginPath();
      ctx.moveTo(m.cx + nodeRadius + 4, gy);
      ctx.lineTo(m.scaleX, gy);
      ctx.strokeStyle = isActive || isHovered
        ? "rgba(94, 231, 210, 0.75)"
        : "rgba(246, 225, 190, 0.18)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Node pip on the scale
      ctx.beginPath();
      ctx.arc(m.scaleX, gy, isActive ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = isActive || isFound ? "#5ee7d2" : "#ffd27a";
      ctx.fill();
    });

    // 3. Live elevation indicator sighting line
    const ratio = state.maxElevation > 0 ? state.elevation / state.maxElevation : 0;
    const indY = m.scaleBottom - ratio * (m.scaleBottom - m.scaleTop);

    ctx.strokeStyle = "rgba(94, 231, 210, 0.8)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(m.left - zonePad - 10, indY);
    ctx.lineTo(m.scaleX + 6, indY);
    ctx.stroke();

    // Glowing indicator pill
    const tagText = `${Math.round(state.elevation)} m`;
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    const tagW = Math.max(48, ctx.measureText(tagText).width + 16);
    const tagH = 22;
    const tagX = m.left - zonePad - tagW - 14;
    const tagY = indY - tagH / 2;

    ctx.fillStyle = "rgba(18, 36, 33, 0.9)";
    ctx.strokeStyle = "#5ee7d2";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(tagX, tagY, tagW, tagH, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#5ee7d2";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tagText, tagX + tagW / 2, indY + 0.5);

    ctx.restore();
  }

  function drawTideOverlay(w, h) {
    if (state.selectedLevel < 2) return;
    const cap = state.selectedLevel === 3 ? 2.8 : 2.5;
    const waveRatio = (state.tideOffset + cap) / (cap * 2); // 0..1
    const baseLevel = h * (0.86 - waveRatio * 0.14);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 24) {
      const y = baseLevel + Math.sin(x * 0.012 + state.elapsed * 1.8) * 8;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, baseLevel - 10, 0, h);
    grad.addColorStop(0, "rgba(94, 231, 210, 0.28)");
    grad.addColorStop(0.5, "rgba(40, 130, 128, 0.22)");
    grad.addColorStop(1, "rgba(18, 52, 58, 0.34)");
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = "rgba(130, 245, 226, 0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    const { width: w, height: h } = state;
    ctx.clearRect(0, 0, w, h);

    drawSky(w, h);
    drawMesas(w, h);
    drawDunes(w, h);
    drawAncientRuins(w, h);
    drawTideOverlay(w, h);
    drawMonolith(w, h);
    drawMeasurementInterface(w, h);
    drawAtmosphere(w, h);
  }

  function loop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const dt = Math.min((timestamp - state.lastTime) / 1000, 0.1);
    state.lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  function init() {
    state.dust = createDustMotes(48);
    loadProgress();
    resize();
    syncLevelUnlockUI();
    updateHUD();
    bindMenuEvents();
    window.addEventListener("resize", resize);
    requestAnimationFrame(loop);
  }

  init();
})();
