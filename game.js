(() => {
  'use strict';

  // --- DOM References ---
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('scoreValue');
  const timerEl = document.getElementById('timerValue');
  const stabilityEl = document.getElementById('stabilityValue');
  const stabilityFillEl = document.getElementById('stabilityFill');
  const stabilityTrackEl = document.querySelector('.stability-track');
  const pressureEl = document.getElementById('pressureValue');
  const pressureFillEl = document.getElementById('pressureFill');
  const elevationEl = document.getElementById('elevationValue');
  const targetElevationEl = document.getElementById('targetElevationValue');
  const balanceStatusEl = document.getElementById('balanceStatus');
  const tideEl = document.getElementById('tideValue');
  const elevationCardEl = document.querySelector('.hud-elevation');
  const statusToastEl = document.getElementById('statusToast');
  const welcomeScreenEl = document.getElementById('welcomeScreen');
  const startGameBtn = document.getElementById('startGameBtn');
  const mainMenuNav = document.getElementById('mainMenuNav');
  const menuPanel = document.getElementById('menuPanel');
  const menuPanelTitle = document.getElementById('menuPanelTitle');
  const menuPanelBody = document.getElementById('menuPanelBody');
  const menuBackBtn = document.getElementById('menuBackBtn');
  const exitGameBtn = document.getElementById('exitGameBtn');

  function startSession(levelNum = 1) {
    if (!state) return;
    resetGame();
    state.level = levelNum;
    state.unlockedLevel = Math.max(state.unlockedLevel, levelNum);
    state.timeRemaining = Math.max(60, 120 - (levelNum - 1) * 15);
    state.shafts[0].targetElevation = 18 + (levelNum - 1) * 3;
    state.shafts[1].targetElevation = 25 + (levelNum - 1) * 4;
    state.shafts[2].targetElevation = Math.min(55, 40 + (levelNum - 1) * 3);
    state.shaft = state.shafts[0];
    state.targetElevation = state.shaft.targetElevation;
    state.started = true;
    if (welcomeScreenEl) welcomeScreenEl.classList.add('hidden');
    updateHUD();
    showToast(`Level ${levelNum} Started · Measure Shaft I → II → III`, 2.4);
  }

  const MENU_PANELS = {
    howToPlay: {
      title: 'How to Play',
      html: '<ul><li>Select vertical shafts in order (<strong>I → II → III</strong>).</li><li>Adjust Tube A and Tube B pressures to match the shaft target <strong>Δh</strong> while keeping pressure <strong>BALANCED</strong>.</li><li>Reposition displaced nodes onto the sheltered <strong>West High</strong> or <strong>East High</strong> pads during desert gusts.</li></ul>',
    },
    gameRules: {
      title: 'Game Rules',
      html: '<ul><li>Measure all three shafts in sequence before the countdown timer expires.</li><li>Keep court <strong>Stability</strong> above <strong>0%</strong> or the survey fails.</li><li>Reversing <strong>EBB</strong> and <strong>FLOOD</strong> tides shift active tube pressures automatically.</li><li>Complete a level to earn a time bonus and unlock the next level.</li></ul>',
    },
    controls: {
      title: 'Controls',
      html: '<ul><li><strong>WASD / ← →</strong> — Move surveyor</li><li><strong>↑ / ↓</strong> — Adjust Tube A pressure</li><li><strong>Q / Z</strong> (or Shift + ↑/↓) — Adjust Tube B pressure</li><li><strong>Space / Click</strong> — Toggle Tube A &nbsp;·&nbsp; <strong>E</strong> — Attune node</li><li><strong>1 / 2 / 3</strong> — Select Shaft &nbsp;·&nbsp; <strong>P</strong> — Pause &nbsp;·&nbsp; <strong>R</strong> — Reset</li></ul>',
    },
    levelSelect: {
      title: 'Level Selection',
      html: '<p style="text-align:center;margin-bottom:8px;">Choose a starting level:</p><div class="level-select-grid"><button class="menu-btn" type="button" data-level="1">Level 1</button><button class="menu-btn" type="button" data-level="2">Level 2</button><button class="menu-btn" type="button" data-level="3">Level 3</button></div>',
    },
  };

  if (startGameBtn) {
    startGameBtn.addEventListener('click', () => startSession(1));
  }

  document.querySelectorAll('.menu-btn[data-panel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-panel');
      const info = MENU_PANELS[key];
      if (!info || !menuPanel || !mainMenuNav) return;
      menuPanelTitle.textContent = info.title;
      menuPanelBody.innerHTML = info.html;
      mainMenuNav.classList.add('hidden');
      menuPanel.classList.remove('hidden');

      menuPanelBody.querySelectorAll('[data-level]').forEach((lvlBtn) => {
        lvlBtn.addEventListener('click', () => {
          startSession(Number(lvlBtn.getAttribute('data-level')));
        });
      });
    });
  });

  if (menuBackBtn) {
    menuBackBtn.addEventListener('click', () => {
      if (menuPanel) menuPanel.classList.add('hidden');
      if (mainMenuNav) mainMenuNav.classList.remove('hidden');
    });
  }

  if (exitGameBtn) {
    exitGameBtn.addEventListener('click', () => {
      showToast('Close this browser tab to exit Glyph Hypsometer.', 2.6);
    });
  }

  // --- World Coordinate Space (logical units, scaled responsively to viewport) ---
  const WORLD = {
    width: 1280,
    height: 720,
    court: {
      top: 295,
      bottom: 650,
      topHalfWidth: 365,
      bottomHalfWidth: 530,
      centerX: 640,
    },
  };

  // --- Input State ---
  const keys = new Set();
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
    ) {
      e.preventDefault();
    }
    if (!keys.has(code)) {
      if (code === 'KeyP') togglePause();
      if (code === 'KeyR') resetGame();
      if (code === 'KeyE') tryInteractNode();
      if (code === 'Space' && !state.paused) togglePrimaryTube();
      if (code === 'Digit1') selectShaft(0);
      if (code === 'Digit2') selectShaft(1);
      if (code === 'Digit3') selectShaft(2);
      if (code === 'KeyN' && state && state.victory) advanceLevel();
    }
    keys.add(code);
  });

  canvas.addEventListener('click', (e) => {
    if (!state || state.paused) return;
    const rect = canvas.getBoundingClientRect();
    const wx = (e.clientX - rect.left - offsetX) / viewScale;
    const wy = (e.clientY - rect.top - offsetY) / viewScale;

    // Hit test any of the three vertical shafts for selection
    for (let i = 0; i < state.shafts.length; i++) {
      const s = state.shafts[i];
      const dx = (wx - s.x) / (s.rx + 18);
      const dy = (wy - s.y) / (s.ry + 22);
      if (dx * dx + dy * dy <= 1) {
        selectShaft(i);
        return;
      }
    }

    // Check anchor pads if a node is currently selected for repositioning
    if (state.selectedNodeIndex !== null) {
      for (let i = 0; i < state.anchors.length; i++) {
        const a = state.anchors[i];
        const dx = wx - a.x;
        const dy = wy - a.y;
        if (Math.hypot(dx, dy) < 42 && !isAnchorOccupied(i)) {
          repositionNode(state.selectedNodeIndex, i);
          state.selectedNodeIndex = null;
          return;
        }
      }
    }

    // Hit test Node B for selection
    const nodeB = state.nodes[1];
    if (wx >= nodeB.x - 44 && wx <= nodeB.x + 44 && wy >= nodeB.y - 170 && wy <= nodeB.y + 32) {
      state.selectedNodeIndex = state.selectedNodeIndex === 1 ? null : 1;
      showToast(state.selectedNodeIndex === 1 ? `${nodeB.label} selected — click a floor pad to move` : 'Selection cleared', 1.6);
      return;
    }

    const primary = state.nodes[0];
    // Hit test the first barometric tube column and plinth
    const hitTube =
      wx >= primary.x - 44 &&
      wx <= primary.x + 44 &&
      wy >= primary.y - 170 &&
      wy <= primary.y + 32;
    if (hitTube) {
      if (state.selectedNodeIndex === 0) {
        state.selectedNodeIndex = null;
        togglePrimaryTube();
      } else {
        state.selectedNodeIndex = 0;
        togglePrimaryTube();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
  });

  // --- Canvas Sizing ---
  let viewScale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    // Cover-fit logical world while keeping central court always visible
    const scaleX = w / WORLD.width;
    const scaleY = h / WORLD.height;
    viewScale = Math.min(scaleX, scaleY);
    // Slight fill boost on ultra-wide or tall viewports if needed without clipping court
    offsetX = (w - WORLD.width * viewScale) * 0.5;
    offsetY = (h - WORLD.height * viewScale) * 0.5;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  // --- Toast Helper ---
  let toastTimer = 0;
  function showToast(msg, duration = 2.0) {
    statusToastEl.textContent = msg;
    statusToastEl.classList.add('visible');
    toastTimer = duration;
  }

  // --- Procedural Grain Pattern for Sandstone ---
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = 128;
  grainCanvas.height = 128;
  const gctx = grainCanvas.getContext('2d');
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    const alpha = Math.random() * 0.08;
    gctx.fillStyle = Math.random() > 0.5 ? `rgba(255,235,200,${alpha})` : `rgba(60,32,16,${alpha})`;
    gctx.fillRect(x, y, Math.random() * 2 + 1, 1);
  }
  const grainPattern = ctx.createPattern(grainCanvas, 'repeat');

  // --- Game State ---
  let state;
  let dustMotes = [];
  let shaftParticles = [];
  let footPuffs = [];

  function createInitialState() {
    return {
      score: 0,
      elapsedTime: 0,
      stability: 100,
      started: false,
      paused: false,
      worldTime: 0,
      player: {
        x: WORLD.court.centerX,
        y: 525,
        vx: 0,
        vy: 0,
        z: 0,       // jump height above ground
        vz: 0,
        facing: 1,  // 1 right, -1 left
        walkCycle: 0,
        stepTimer: 0,
        radius: 18,
      },
      // Repositionable measurement anchor pads on the court floor (West High & East High are protected zones)
      anchors: [
        { id: 'W1', label: 'West High', x: 345, y: 445, pressureBias: 0.04, protected: true },
        { id: 'W2', label: 'West Mid', x: 295, y: 535, pressureBias: 0.0, protected: false },
        { id: 'W3', label: 'West Low', x: 420, y: 585, pressureBias: -0.06, protected: false },
        { id: 'E1', label: 'East High', x: 935, y: 445, pressureBias: 0.04, protected: true },
        { id: 'E2', label: 'East Mid', x: 985, y: 535, pressureBias: 0.0, protected: false },
        { id: 'E3', label: 'East Low', x: 860, y: 585, pressureBias: -0.06, protected: false },
      ],
      selectedNodeIndex: null,
      // Two barometric tube nodes placed symmetrically on the court
      nodes: [
        {
          id: 'WEST',
          label: 'Node A · West Tube',
          x: 345,
          y: 445,
          active: false,
          pressure: 0.32,
          targetPressure: 0.32,
          phase: 0.4,
          pulse: 0,
          cooldown: 0,
          color: '#58c4b8',
          glyph: '∆',
        },
        {
          id: 'EAST',
          label: 'Node B · East Tube',
          x: 935,
          y: 445,
          pressure: 0.48,
          targetPressure: 0.52,
          phase: 2.2,
          pulse: 0,
          cooldown: 0,
          color: '#f2a447',
          glyph: '∇',
        },
      ],
      // Three vertical shafts with individual elevation targets & pressure balance requirements
      shafts: [
        {
          id: 'I',
          label: 'SHAFT I',
          x: 475,
          y: 382,
          rx: 52,
          ry: 22,
          depthPulse: 0,
          targetElevation: 18,
          minAvgPressure: 0.42,
          maxAvgPressure: 0.62,
          completed: false,
        },
        {
          id: 'II',
          label: 'SHAFT II',
          x: WORLD.court.centerX,
          y: 365,
          rx: 60,
          ry: 25,
          depthPulse: 0,
          targetElevation: 25,
          minAvgPressure: 0.50,
          maxAvgPressure: 0.72,
          completed: false,
        },
        {
          id: 'III',
          label: 'SHAFT III',
          x: 805,
          y: 382,
          rx: 52,
          ry: 22,
          depthPulse: 0,
          targetElevation: 40,
          minAvgPressure: 0.58,
          maxAvgPressure: 0.85,
          completed: false,
        },
      ],
      selectedShaftIndex: 0,
      level: 1,
      unlockedLevel: 1,
      shaftSequence: [0, 1, 2],
      sequenceStep: 0,
      timeRemaining: 120,
      gameOver: false,
      victory: false,
      pressureBalanced: false,
      // Phase 11/12: Ebb & Flood current tides affecting active barometric tubes
      ebbPhase: 0,
      ebbStrength: 0.032,
      tideMode: 'EBB',
      tideTimer: 0,
      tideCycleSeconds: 12,
      // Phase 16: Eroding desert wind system
      windState: 'CALM', // CALM -> WARNING -> GUST
      windTimer: 0,
      windStrength: 0,
      // Active shaft pointer & target (synced by selectShaft)
      shaft: null,
      // Phase 5/6: Hypsometer elevation measurement between Node A and Node B
      elevationDiff: 0,
      targetElevation: 25,
      targetTolerance: 2,
      measurementSuccess: false,
    };
  }

  function initAmbientParticles() {
    dustMotes = Array.from({ length: 46 }, () => ({
      x: Math.random() * WORLD.width,
      y: Math.random() * WORLD.height,
      r: Math.random() * 2.2 + 0.8,
      vx: Math.random() * 14 + 6,
      vy: (Math.random() - 0.5) * 6,
      alpha: Math.random() * 0.35 + 0.1,
    }));

    shaftParticles = Array.from({ length: 24 }, () => ({
      angle: Math.random() * Math.PI * 2,
      radiusFrac: Math.random() * 0.78,
      yOffset: Math.random() * 170,
      speed: Math.random() * 28 + 18,
      alpha: Math.random() * 0.45 + 0.2,
      size: Math.random() * 2.2 + 1.1,
    }));

    footPuffs = [];
  }

  function isAnchorOccupied(anchorIndex) {
    const a = state.anchors[anchorIndex];
    return state.nodes.some((n) => Math.hypot(n.x - a.x, n.y - a.y) < 12);
  }

  function repositionNode(nodeIndex, anchorIndex) {
    const node = state.nodes[nodeIndex];
    const anchor = state.anchors[anchorIndex];
    if (!node || !anchor) return;
    node.x = anchor.x;
    node.y = anchor.y;
    node.targetPressure = Math.max(0.08, Math.min(0.95, node.targetPressure + anchor.pressureBias));
    node.pulse = 1;
    spawnFootPuff(anchor.x, anchor.y + 8, 9);
    showToast(`Moved ${node.label} → ${anchor.label}`, 1.6);
  }

  function selectShaft(index) {
    if (!state || index < 0 || index >= state.shafts.length) return;
    state.selectedShaftIndex = index;
    state.shaft = state.shafts[index];
    state.targetElevation = state.shaft.targetElevation;
    state.measurementSuccess = state.shaft.completed;
    showToast(`Selected ${state.shaft.label} · Target: ${state.targetElevation} m`, 1.5);
    updateHUD();
  }

  function advanceLevel() {
    if (!state || !state.victory) return;
    const nextLevel = state.level + 1;
    const carryScore = state.score;
    const unlocked = Math.max(state.unlockedLevel, nextLevel);
    state = createInitialState();
    state.level = nextLevel;
    state.unlockedLevel = unlocked;
    state.score = carryScore;
    state.timeRemaining = Math.max(60, 120 - (nextLevel - 1) * 15);
    // Scale shaft targets slightly for the newly unlocked level
    state.shafts[0].targetElevation = 18 + (nextLevel - 1) * 3;
    state.shafts[1].targetElevation = 25 + (nextLevel - 1) * 4;
    state.shafts[2].targetElevation = Math.min(55, 40 + (nextLevel - 1) * 3);
    state.shaft = state.shafts[0];
    state.targetElevation = state.shaft.targetElevation;
    initAmbientParticles();
    updateHUD();
    showToast(`LEVEL ${nextLevel} UNLOCKED · New targets loaded!`, 2.5);
  }

  function resetGame() {
    state = createInitialState();
    state.shaft = state.shafts[state.selectedShaftIndex];
    state.targetElevation = state.shaft.targetElevation;
    initAmbientParticles();
    updateHUD();
    showToast('Monolith Court Initialized · 3 Shafts Active', 1.8);
  }

  function togglePause() {
    state.paused = !state.paused;
    showToast(state.paused ? 'Paused' : 'Resumed', 1.2);
  }

  function triggerJump() {
    const p = state.player;
    if (p.z <= 0.1) {
      p.vz = 260;
      spawnFootPuff(p.x, p.y, 5);
    }
  }

  function spawnFootPuff(x, y, count = 3) {
    for (let i = 0; i < count; i++) {
      footPuffs.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 32,
        vy: -Math.random() * 18 - 6,
        r: Math.random() * 5 + 3,
        life: 1,
      });
    }
  }

  function togglePrimaryTube() {
    const node = state.nodes[0];
    node.active = !node.active;
    node.targetPressure = node.active ? 0.78 : 0.24;
    node.pulse = 1;
    spawnFootPuff(node.x, node.y + 8, node.active ? 10 : 4);
    if (node.active) {
      state.score += 25;
      state.stability = Math.min(100, state.stability + 6);
      showToast(`${node.label} ACTIVATED`, 1.4);
    } else {
      showToast(`${node.label} DEACTIVATED`, 1.4);
    }
    updateHUD();
  }

  function tryInteractNode() {
    if (state.paused) return;
    const p = state.player;
    let closest = null;
    let bestDist = 96;

    for (const node of state.nodes) {
      const d = Math.hypot(p.x - node.x, p.y - node.y);
      if (d < bestDist) {
        bestDist = d;
        closest = node;
      }
    }

    if (!closest) return;
    if (closest.cooldown > 0) {
      showToast(`${closest.label} recalibrating...`, 1.0);
      return;
    }

    // Tactile Phase 1 attunement feedback
    closest.pulse = 1;
    closest.cooldown = 1.6;
    closest.pressure = Math.min(0.95, Math.max(0.25, closest.pressure + 0.12));
    state.stability = Math.min(100, state.stability + 12);
    state.score += 100;
    spawnFootPuff(closest.x, closest.y + 8, 8);
    showToast(`Attuned ${closest.label}  +100`, 1.6);
    updateHUD();
  }

  // --- Court Bounds Helper (Trapezoid) ---
  function getCourtHalfWidthAtY(y) {
    const t = Math.max(0, Math.min(1, (y - WORLD.court.top) / (WORLD.court.bottom - WORLD.court.top)));
    return WORLD.court.topHalfWidth + (WORLD.court.bottomHalfWidth - WORLD.court.topHalfWidth) * t;
  }

  // --- Update Loop ---
  function update(dt) {
    state.worldTime += dt;

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) {
        statusToastEl.classList.remove('visible');
      }
    }

    if (state.paused || !state.started || state.gameOver || state.victory) return;

    state.elapsedTime += dt;
    state.timeRemaining = Math.max(0, state.timeRemaining - dt);
    if (state.timeRemaining <= 0) {
      state.gameOver = true;
      showToast('TIME EXPIRED! Press R to retry the sequence.', 5.0);
      updateHUD();
      return;
    }

    // Phase 16: Eroding desert wind cycle (CALM -> WARNING -> GUST)
    state.windTimer += dt;
    if (state.windState === 'CALM' && state.windTimer >= 10) {
      state.windState = 'WARNING';
      state.windTimer = 0;
      showToast('WARNING: Strong desert wind approaching!', 2.2);
    } else if (state.windState === 'WARNING' && state.windTimer >= 3.5) {
      state.windState = 'GUST';
      state.windTimer = 0;
      showToast('DESERT GUST! Stability eroding — hold steady!', 2.0);
    } else if (state.windState === 'GUST' && state.windTimer >= 5.0) {
      state.windState = 'CALM';
      state.windTimer = 0;
    }
    const targetWind = state.windState === 'GUST' ? 1 : state.windState === 'WARNING' ? 0.35 : 0;
    state.windStrength += (targetWind - state.windStrength) * dt * 2.5;
    if (state.windState === 'GUST') {
      state.stability = Math.max(0, state.stability - 1.8 * dt);
      // Phase 17/18: Push exposed hypsometer nodes downwind unless shielded in a protected zone
      for (const node of state.nodes) {
        const isProtected = state.anchors.some(
          (a) => a.protected && Math.hypot(node.x - a.x, node.y - a.y) < 36
        );
        if (!isProtected) {
          const hw = getCourtHalfWidthAtY(node.y) - 52;
          node.x = Math.min(WORLD.court.centerX + hw, node.x + 14 * dt);
        }
      }
    }

    // Gentle stability drift (can drop to 0 in Phase 20 survival challenge)
    const pressureDiff = Math.abs(state.nodes[0].pressure - state.nodes[1].pressure);
    const driftRate = 0.45 + pressureDiff * 1.4;
    state.stability = Math.max(0, state.stability - driftRate * dt);
    if (state.stability <= 0) {
      state.gameOver = true;
      showToast('STABILITY COLLAPSED! Press R to retry.', 5.0);
      updateHUD();
      return;
    }

    // Adjust Tube A (Up/Down) and Tube B (Q/Z or Shift+Up/Down) pressures continuously
    const primaryNode = state.nodes[0];
    const secondaryNode = state.nodes[1];
    const pressureAdjustRate = 0.55;
    if (keys.has('ArrowUp') && !keys.has('ShiftLeft') && !keys.has('ShiftRight')) {
      primaryNode.targetPressure = Math.min(0.98, primaryNode.targetPressure + pressureAdjustRate * dt);
      primaryNode.pulse = Math.max(primaryNode.pulse, 0.28);
    }
    if (keys.has('ArrowDown') && !keys.has('ShiftLeft') && !keys.has('ShiftRight')) {
      primaryNode.targetPressure = Math.max(0.05, primaryNode.targetPressure - pressureAdjustRate * dt);
      primaryNode.pulse = Math.max(primaryNode.pulse, 0.28);
    }
    if (keys.has('KeyQ') || (keys.has('ArrowUp') && (keys.has('ShiftLeft') || keys.has('ShiftRight')))) {
      secondaryNode.targetPressure = Math.min(0.98, secondaryNode.targetPressure + pressureAdjustRate * dt);
      secondaryNode.pulse = Math.max(secondaryNode.pulse, 0.28);
    }
    if (keys.has('KeyZ') || (keys.has('ArrowDown') && (keys.has('ShiftLeft') || keys.has('ShiftRight')))) {
      secondaryNode.targetPressure = Math.max(0.05, secondaryNode.targetPressure - pressureAdjustRate * dt);
      secondaryNode.pulse = Math.max(secondaryNode.pulse, 0.28);
    }

    // Phase 11/12: Ebb & Flood current tides alternate direction periodically
    state.tideTimer += dt;
    if (state.tideTimer >= state.tideCycleSeconds) {
      state.tideTimer = 0;
      state.tideMode = state.tideMode === 'EBB' ? 'FLOOD' : 'EBB';
      showToast(`TIDE SHIFT: ${state.tideMode} CURRENT — Adjust pressure!`, 2.2);
    }
    state.ebbPhase += dt * 0.45;
    const tideDir = state.tideMode === 'FLOOD' ? 1 : -1;
    // Phase 19: Combined hazards amplify tide drift slightly during desert gusts
    const hazardMultiplier = state.windState === 'GUST' ? 1.45 : 1.0;
    const tideCurrent = Math.abs(Math.sin(state.ebbPhase)) * state.ebbStrength * tideDir * hazardMultiplier;

    // Update barometric tube nodes
    for (const node of state.nodes) {
      node.phase += dt * 1.3;
      const oscillation = Math.sin(node.phase) * 0.08 + Math.sin(node.phase * 2.1) * 0.025;
      const isActive = node.active !== false;
      if (isActive) {
        node.targetPressure = Math.max(0.05, Math.min(0.98, node.targetPressure + tideCurrent * dt));
      }
      node.pressure += (node.targetPressure + oscillation - node.pressure) * dt * 1.8;
      if (node.pulse > 0) node.pulse = Math.max(0, node.pulse - dt * 1.8);
      if (node.cooldown > 0) node.cooldown = Math.max(0, node.cooldown - dt);
    }

    // Validate whether the two connected nodes meet the selected shaft's pressure requirement
    const avgPressure = (state.nodes[0].pressure + state.nodes[1].pressure) * 0.5;
    state.pressureBalanced =
      avgPressure >= state.shaft.minAvgPressure && avgPressure <= state.shaft.maxAvgPressure;

    // Calculate live elevation difference between the two connected hypsometer nodes
    state.elevationDiff = Math.round(Math.abs(state.nodes[0].pressure - state.nodes[1].pressure) * 100);
    const expectedIndex = state.shaftSequence[state.sequenceStep];
    const isExpectedShaft = state.selectedShaftIndex === expectedIndex;
    if (
      !state.shaft.completed &&
      isExpectedShaft &&
      state.pressureBalanced &&
      Math.abs(state.elevationDiff - state.targetElevation) <= state.targetTolerance
    ) {
      state.shaft.completed = true;
      state.measurementSuccess = true;
      const syncBonus = 150;
      state.score += 500 + syncBonus;
      state.stability = 100;
      state.nodes[0].pulse = 1;
      state.nodes[1].pulse = 1;
      state.sequenceStep += 1;

      const allMeasured = state.shafts.every((s) => s.completed);
      if (allMeasured || state.sequenceStep >= state.shaftSequence.length) {
        const timeBonus = Math.round(state.timeRemaining * 5);
        state.score += timeBonus;
        state.unlockedLevel = Math.max(state.unlockedLevel, state.level + 1);
        state.victory = true;
        showToast(`LEVEL ${state.level} COMPLETE! Time Bonus +${timeBonus} · Level ${state.unlockedLevel} Unlocked!`, 6.0);
      } else {
        const nextIdx = state.shaftSequence[state.sequenceStep];
        state.selectedShaftIndex = nextIdx;
        state.shaft = state.shafts[nextIdx];
        state.targetElevation = state.shaft.targetElevation;
        state.measurementSuccess = state.shaft.completed;
        showToast(`SUCCESS! Next in sequence: ${state.shaft.label} (${state.targetElevation} m)  +500`, 3.5);
      }
    }

    // Shaft ambient pulse
    state.shaft.depthPulse = (Math.sin(state.worldTime * 2.0) + 1) * 0.5;

    // Player movement
    const p = state.player;
    let ix = 0;
    let iy = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;

    if (ix !== 0 && iy !== 0) {
      const inv = 1 / Math.SQRT2;
      ix *= inv;
      iy *= inv;
    }

    const moveAccel = 1650;
    const maxSpeed = 245;
    const friction = 10.5;

    if (ix !== 0 || iy !== 0) {
      p.vx += ix * moveAccel * dt;
      p.vy += iy * moveAccel * dt * 0.8;
      if (ix !== 0) p.facing = ix > 0 ? 1 : -1;
    } else {
      p.vx *= Math.exp(-friction * dt);
      p.vy *= Math.exp(-friction * dt);
    }

    const speed = Math.hypot(p.vx, p.vy);
    if (speed > maxSpeed) {
      const s = maxSpeed / speed;
      p.vx *= s;
      p.vy *= s;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Jump physics
    if (p.z > 0 || p.vz > 0) {
      p.vz -= 760 * dt;
      p.z += p.vz * dt;
      if (p.z <= 0) {
        p.z = 0;
        p.vz = 0;
        spawnFootPuff(p.x, p.y, 4);
      }
    }

    // Walk animation
    if (speed > 18 && p.z <= 0.1) {
      p.walkCycle += dt * (speed * 0.048);
      p.stepTimer += dt;
      if (p.stepTimer > 0.28) {
        p.stepTimer = 0;
        spawnFootPuff(p.x, p.y + 2, 1);
      }
    } else {
      p.walkCycle *= 0.85;
    }

    // Constrain to sandstone court trapezoid and cancel velocity into walls
    const minY = WORLD.court.top + 34;
    const maxY = WORLD.court.bottom - 18;
    if (p.y < minY) {
      p.y = minY;
      if (p.vy < 0) p.vy = 0;
    } else if (p.y > maxY) {
      p.y = maxY;
      if (p.vy > 0) p.vy = 0;
    }

    const halfW = getCourtHalfWidthAtY(p.y) - 34;
    const minX = WORLD.court.centerX - halfW;
    const maxX = WORLD.court.centerX + halfW;
    if (p.x < minX) {
      p.x = minX;
      if (p.vx < 0) p.vx = 0;
    } else if (p.x > maxX) {
      p.x = maxX;
      if (p.vx > 0) p.vx = 0;
    }

    // Gentle push away from the vertical shaft rim so player can inspect it without falling in
    const dxShaft = (p.x - state.shaft.x) / (state.shaft.rx + 18);
    const dyShaft = (p.y - state.shaft.y) / (state.shaft.ry + 16);
    const shaftDist = Math.hypot(dxShaft, dyShaft);
    if (shaftDist < 1 && shaftDist > 0.0001) {
      const push = 1 / shaftDist;
      p.x = state.shaft.x + dxShaft * push * (state.shaft.rx + 18);
      p.y = state.shaft.y + dyShaft * push * (state.shaft.ry + 16);
    }

    // Ambient dust motes (accelerated by desert wind)
    const windBoost = 1 + state.windStrength * 6.5;
    for (const m of dustMotes) {
      m.x += m.vx * windBoost * dt;
      m.y += m.vy * dt + Math.sin(state.worldTime + m.x * 0.01) * 4 * dt;
      if (m.x > WORLD.width + 10) {
        m.x = -10;
        m.y = Math.random() * WORLD.height;
      }
    }

    // Shaft draft particles rising from depth
    for (const sp of shaftParticles) {
      sp.yOffset += sp.speed * dt;
      if (sp.yOffset > 175) {
        sp.yOffset = 0;
        sp.angle = Math.random() * Math.PI * 2;
        sp.radiusFrac = Math.random() * 0.78;
      }
    }

    // Foot puffs
    for (let i = footPuffs.length - 1; i >= 0; i--) {
      const f = footPuffs[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.r += dt * 10;
      f.life -= dt * 2.1;
      if (f.life <= 0) footPuffs.splice(i, 1);
    }

    updateHUD();
  }

  function formatTimer(seconds) {
    const total = Math.floor(seconds);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function updateHUD() {
    scoreEl.textContent = String(state.score);
    timerEl.textContent = formatTimer(state.timeRemaining);

    const pct = Math.round(state.stability);
    stabilityEl.textContent = `${pct}%`;
    stabilityFillEl.style.width = `${pct}%`;
    stabilityTrackEl.setAttribute('aria-valuenow', String(pct));

    const pressurePct = Math.round(state.nodes[0].pressure * 100);
    if (pressureEl) pressureEl.textContent = `${pressurePct}%`;
    if (pressureFillEl) pressureFillEl.style.width = `${pressurePct}%`;

    if (elevationEl) elevationEl.textContent = `${state.elevationDiff} m`;
    if (targetElevationEl) targetElevationEl.textContent = `${state.targetElevation} m`;
    if (balanceStatusEl) {
      balanceStatusEl.textContent = state.pressureBalanced ? 'BALANCED' : 'UNBALANCED';
      balanceStatusEl.classList.toggle('balanced', state.pressureBalanced);
    }
    if (elevationCardEl) {
      elevationCardEl.classList.toggle('matched', state.measurementSuccess);
    }

    if (tideEl) {
      const secsLeft = Math.max(0, Math.ceil(state.tideCycleSeconds - state.tideTimer));
      tideEl.textContent = `${state.tideMode} · ${secsLeft}s`;
      tideEl.classList.toggle('tide-flood', state.tideMode === 'FLOOD');
      tideEl.classList.toggle('tide-ebb', state.tideMode !== 'FLOOD');
    }

    stabilityFillEl.classList.remove('warning', 'critical');
    if (pct < 35) {
      stabilityFillEl.classList.add('critical');
    } else if (pct < 65) {
      stabilityFillEl.classList.add('warning');
    }
  }

  // --- Rendering ---
  function drawSkyAndBackdrop() {
    const sky = ctx.createLinearGradient(0, 0, 0, WORLD.height);
    sky.addColorStop(0, '#2a1d19');
    sky.addColorStop(0.28, '#5a3829');
    sky.addColorStop(0.55, '#b67847');
    sky.addColorStop(0.8, '#dfb27b');
    sky.addColorStop(1, '#9c683d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    // Warm desert sun glow
    const sun = ctx.createRadialGradient(640, 175, 16, 640, 175, 310);
    sun.addColorStop(0, 'rgba(255, 240, 200, 0.85)');
    sun.addColorStop(0.25, 'rgba(255, 205, 130, 0.32)');
    sun.addColorStop(1, 'rgba(255, 180, 100, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height * 0.65);

    // Distant monolith silhouettes
    ctx.fillStyle = 'rgba(72, 43, 30, 0.55)';
    const pillars = [
      [110, 135, 68, 220],
      [225, 185, 42, 160],
      [1015, 170, 50, 180],
      [1110, 120, 82, 240],
      [490, 205, 32, 120],
      [758, 195, 36, 130],
    ];
    for (const [x, y, w, h] of pillars) {
      ctx.fillRect(x, y, w, h);
    }

    // Slanted soft sunbeams
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const beamGrad = ctx.createLinearGradient(520, 0, 760, 620);
    beamGrad.addColorStop(0, 'rgba(255, 222, 168, 0.09)');
    beamGrad.addColorStop(1, 'rgba(255, 222, 168, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(470, 0);
    ctx.lineTo(660, 0);
    ctx.lineTo(940, 680);
    ctx.lineTo(680, 680);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawSandstoneCourt() {
    const c = WORLD.court;
    const tl = { x: c.centerX - c.topHalfWidth, y: c.top };
    const tr = { x: c.centerX + c.topHalfWidth, y: c.top };
    const bl = { x: c.centerX - c.bottomHalfWidth, y: c.bottom };
    const br = { x: c.centerX + c.bottomHalfWidth, y: c.bottom };

    // Court cliff skirt / thickness
    const skirtGrad = ctx.createLinearGradient(0, c.bottom, 0, c.bottom + 54);
    skirtGrad.addColorStop(0, '#7c4c2a');
    skirtGrad.addColorStop(1, '#3b2214');
    ctx.fillStyle = skirtGrad;
    ctx.beginPath();
    ctx.moveTo(bl.x, bl.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(br.x - 16, br.y + 54);
    ctx.lineTo(bl.x + 16, bl.y + 54);
    ctx.closePath();
    ctx.fill();

    // Main court top surface
    const floorGrad = ctx.createLinearGradient(0, c.top, 0, c.bottom);
    floorGrad.addColorStop(0, '#d8aa74');
    floorGrad.addColorStop(0.55, '#c7935b');
    floorGrad.addColorStop(1, '#a97240');
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.fill();

    // Apply procedural sandstone grain
    if (grainPattern) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = grainPattern;
      ctx.fillRect(bl.x, tl.y, br.x - bl.x, bl.y - tl.y);

      // Carved stone grid lines with perspective
      ctx.strokeStyle = 'rgba(72, 42, 20, 0.24)';
      ctx.lineWidth = 1.4;
      const rows = 7;
      for (let i = 1; i < rows; i++) {
        const t = i / rows;
        const y = c.top + (c.bottom - c.top) * (t * t * 0.35 + t * 0.65);
        const hw = getCourtHalfWidthAtY(y);
        ctx.beginPath();
        ctx.moveTo(c.centerX - hw, y);
        ctx.lineTo(c.centerX + hw, y);
        ctx.stroke();
      }
      const cols = 8;
      for (let i = 1; i < cols; i++) {
        const frac = i / cols;
        ctx.beginPath();
        ctx.moveTo(tl.x + (tr.x - tl.x) * frac, tl.y);
        ctx.lineTo(bl.x + (br.x - bl.x) * frac, bl.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Carved brass rim around court
    ctx.strokeStyle = 'rgba(229, 186, 108, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.stroke();

    // Repositionable measurement anchor pads on the court floor
    for (let i = 0; i < state.anchors.length; i++) {
      const a = state.anchors[i];
      const occupied = isAnchorOccupied(i);
      const highlight = state.selectedNodeIndex !== null && !occupied;

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(a.x, a.y + 6, 30, 12, 0, 0, Math.PI * 2);
      ctx.fillStyle = highlight ? 'rgba(88, 196, 184, 0.22)' : 'rgba(42, 26, 16, 0.32)';
      ctx.fill();
      ctx.strokeStyle = highlight ? '#72f2bd' : occupied ? 'rgba(212, 166, 86, 0.5)' : 'rgba(212, 166, 86, 0.32)';
      ctx.lineWidth = highlight ? 2.4 : 1.5;
      ctx.setLineDash(highlight ? [] : [5, 5]);
      ctx.stroke();

      if (highlight) {
        ctx.fillStyle = 'rgba(245, 230, 204, 0.85)';
        ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(a.label.toUpperCase(), a.x, a.y + 28);
      }
      ctx.restore();
    }

    // Engraved pressure conduits connecting the two nodes to the central shaft
    drawConduitLine(state.nodes[0], state.shaft, state.nodes[0].color);
    drawConduitLine(state.nodes[1], state.shaft, state.nodes[1].color);

    // Flanking monolith pillars
    drawMonolithPillar(228, 305, 62, 235, false);
    drawMonolithPillar(990, 305, 62, 235, true);
    drawMonolithPillar(142, 415, 58, 225, false);
    drawMonolithPillar(1080, 415, 58, 225, true);
  }

  function drawConduitLine(node, shaft, color) {
    ctx.save();
    ctx.strokeStyle = 'rgba(54, 32, 18, 0.45)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(node.x, node.y + 4);
    ctx.quadraticCurveTo((node.x + shaft.x) * 0.5, shaft.y + 48, shaft.x, shaft.y + 4);
    ctx.stroke();

    const isActive = node.active !== false;
    const pulseAlpha = isActive ? 0.35 + node.pressure * 0.45 + node.pulse * 0.3 : 0.14;
    ctx.strokeStyle = color;
    ctx.globalAlpha = Math.min(1, pulseAlpha);
    ctx.lineWidth = isActive ? 3 : 1.6;
    ctx.setLineDash([10, 12]);
    ctx.lineDashOffset = isActive ? -state.worldTime * 48 : 0;
    ctx.beginPath();
    ctx.moveTo(node.x, node.y + 4);
    ctx.quadraticCurveTo((node.x + shaft.x) * 0.5, shaft.y + 48, shaft.x, shaft.y + 4);
    ctx.stroke();
    ctx.restore();
  }

  function drawMonolithPillar(x, bottomY, width, height, mirror) {
    const topY = bottomY - height;
    const bodyGrad = ctx.createLinearGradient(x, 0, x + width, 0);
    if (mirror) {
      bodyGrad.addColorStop(0, '#8e5a33');
      bodyGrad.addColorStop(0.65, '#c9935a');
      bodyGrad.addColorStop(1, '#e0b37e');
    } else {
      bodyGrad.addColorStop(0, '#e0b37e');
      bodyGrad.addColorStop(0.45, '#c68f56');
      bodyGrad.addColorStop(1, '#7d4d2c');
    }

    // Contact shadow
    ctx.fillStyle = 'rgba(35, 18, 10, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x + width * 0.5 + (mirror ? 8 : -8), bottomY + 2, width * 0.68, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main sandstone block
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(x, topY, width, height);

    // Top bevel cap
    ctx.fillStyle = '#ead0a6';
    ctx.fillRect(x - 4, topY - 8, width + 8, 10);

    // Brass banding
    ctx.fillStyle = '#c89b49';
    ctx.fillRect(x, topY + 28, width, 6);
    ctx.fillRect(x, bottomY - 38, width, 6);

    // Carved vertical flute lines
    ctx.strokeStyle = 'rgba(72, 40, 20, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + width * 0.35, topY + 42);
    ctx.lineTo(x + width * 0.35, bottomY - 46);
    ctx.moveTo(x + width * 0.65, topY + 42);
    ctx.lineTo(x + width * 0.65, bottomY - 46);
    ctx.stroke();
  }

  function drawVerticalShaft() {
    for (let i = 0; i < state.shafts.length; i++) {
      const s = state.shafts[i];
      const isSelected = i === state.selectedShaftIndex;
      s.depthPulse = state.shaft.depthPulse;

      // Outer stepped stone ring
      ctx.save();
      ctx.fillStyle = '#8d5b34';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 4, s.rx + 18, s.ry + 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isSelected ? '#e8c48d' : '#cfa36e';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.rx + 12, s.ry + 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deep vertical shaft opening
      const pitGrad = ctx.createRadialGradient(s.x, s.y - 4, 6, s.x, s.y + 10, s.rx + 8);
      pitGrad.addColorStop(0, s.completed ? '#123830' : '#0f2222');
      pitGrad.addColorStop(0.55, '#17110e');
      pitGrad.addColorStop(1, '#0b0806');
      ctx.fillStyle = pitGrad;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Clip to shaft interior for depth rings
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
      ctx.clip();

      const ringColor = s.completed ? '114, 242, 189' : '88, 196, 184';
      for (let r = 1; r <= 4; r++) {
        ctx.strokeStyle = `rgba(${ringColor}, ${(isSelected ? 0.34 : 0.16) - r * 0.03 + s.depthPulse * 0.05})`;
        ctx.lineWidth = isSelected ? 1.8 : 1.2;
        ctx.beginPath();
        ctx.ellipse(s.x, s.y + r * 6, s.rx - r * 8, s.ry - r * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Center altimetric glyph core glow
      const core = ctx.createRadialGradient(s.x, s.y + 14, 2, s.x, s.y + 14, 30);
      core.addColorStop(0, `rgba(${ringColor}, ${(isSelected ? 0.45 : 0.18) + s.depthPulse * 0.2})`);
      core.addColorStop(1, `rgba(${ringColor}, 0)`);
      ctx.fillStyle = core;
      ctx.fillRect(s.x - s.rx, s.y - s.ry, s.rx * 2, s.ry * 2);
      ctx.restore();

      // Rim highlight for selected/completed shaft
      ctx.strokeStyle = s.completed ? '#72f2bd' : isSelected ? '#f2c265' : '#9c7742';
      ctx.lineWidth = isSelected ? 3.5 : 2;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.rx + 2, s.ry + 1, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Rising air draft particles above selected shaft
      if (isSelected) {
        for (const sp of shaftParticles) {
          const px = s.x + Math.cos(sp.angle) * s.rx * sp.radiusFrac;
          const py = s.y - sp.yOffset;
          const fade = 1 - sp.yOffset / 175;
          ctx.fillStyle = `rgba(145, 228, 218, ${sp.alpha * fade})`;
          ctx.beginPath();
          ctx.arc(px, py, sp.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Label & target elevation under shaft rim
      ctx.fillStyle = s.completed ? '#72f2bd' : isSelected ? '#f5e6cc' : 'rgba(245, 230, 204, 0.55)';
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const status = s.completed ? ' ✓' : '';
      ctx.fillText(`${s.label} · ${s.targetElevation}m${status}`, s.x, s.y + s.ry + 22);
    }
  }

  function drawBarometricNode(node) {
    const p = state.player;
    const dist = Math.hypot(p.x - node.x, p.y - node.y);
    const isNear = dist < 96;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(30, 16, 8, 0.34)';
    ctx.beginPath();
    ctx.ellipse(node.x, node.y + 8, 42, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Interactive proximity ring
    if (isNear || node.pulse > 0) {
      const ringR = 46 + (1 - node.pulse) * 14;
      ctx.save();
      ctx.strokeStyle = node.color;
      ctx.globalAlpha = Math.max(isNear ? 0.55 : 0, node.pulse * 0.9);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(node.x, node.y + 6, ringR, ringR * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Carved sandstone plinth
    ctx.fillStyle = '#8b5a34';
    ctx.fillRect(node.x - 28, node.y - 16, 56, 24);
    ctx.fillStyle = '#ddb37c';
    ctx.beginPath();
    ctx.ellipse(node.x, node.y - 16, 28, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glass barometric tube body
    const tubeX = node.x - 16;
    const tubeTop = node.y - 146;
    const tubeW = 32;
    const tubeH = 128;

    ctx.fillStyle = 'rgba(20, 28, 30, 0.78)';
    ctx.strokeStyle = 'rgba(232, 210, 170, 0.45)';
    ctx.lineWidth = 2;
    roundRect(ctx, tubeX, tubeTop, tubeW, tubeH, 14);
    ctx.fill();
    ctx.stroke();

    // Barometric fluid column
    const fillH = Math.max(12, Math.min(tubeH - 12, node.pressure * (tubeH - 10)));
    const fluidY = tubeTop + tubeH - fillH - 4;
    const fluidGrad = ctx.createLinearGradient(0, fluidY, 0, tubeTop + tubeH);
    fluidGrad.addColorStop(0, '#fff3d6');
    fluidGrad.addColorStop(0.14, node.color);
    fluidGrad.addColorStop(1, 'rgba(30, 50, 52, 0.95)');

    ctx.save();
    roundRect(ctx, tubeX + 4, tubeTop + 4, tubeW - 8, tubeH - 8, 10);
    ctx.clip();
    ctx.fillStyle = fluidGrad;
    ctx.fillRect(tubeX + 4, fluidY, tubeW - 8, fillH + 6);

    // Meniscus highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillRect(tubeX + 6, fluidY, tubeW - 12, 3);
    ctx.restore();

    // Glass specular sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(tubeX + 5, tubeTop + 12, 4, tubeH - 24);

    // Graduation tick marks
    ctx.strokeStyle = 'rgba(245, 230, 204, 0.45)';
    ctx.lineWidth = 1.2;
    for (let i = 1; i <= 5; i++) {
      const ty = tubeTop + (tubeH / 6) * i;
      ctx.beginPath();
      ctx.moveTo(tubeX + tubeW - 9, ty);
      ctx.lineTo(tubeX + tubeW - 2, ty);
      ctx.stroke();
    }

    // Brass top & bottom collars
    ctx.fillStyle = '#c89b49';
    ctx.fillRect(node.x - 20, tubeTop - 8, 40, 12);
    ctx.fillRect(node.x - 22, node.y - 24, 44, 10);

    // Top glyph finial
    const isActive = node.active !== false;
    ctx.fillStyle = isActive ? node.color : 'rgba(200, 180, 150, 0.4)';
    ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(node.glyph, node.x, tubeTop - 16);

    // Active / Offline status indicator under plinth for primary tube
    if (node.id === 'WEST') {
      ctx.save();
      ctx.fillStyle = 'rgba(24, 17, 13, 0.85)';
      ctx.strokeStyle = isActive ? node.color : 'rgba(180, 150, 115, 0.4)';
      ctx.lineWidth = 1.2;
      roundRect(ctx, node.x - 42, node.y + 18, 84, 19, 9);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isActive ? node.color : '#c2aa86';
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isActive ? 'ACTIVE' : 'OFFLINE', node.x, node.y + 31);
      ctx.restore();
    }

    // Prompt when player is nearby
    if (isNear) {
      ctx.save();
      ctx.fillStyle = 'rgba(24, 17, 13, 0.88)';
      ctx.strokeStyle = node.color;
      ctx.lineWidth = 1.4;
      roundRect(ctx, node.x - 52, tubeTop - 52, 104, 24, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f5e6cc';
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('[E] ATTUNE', node.x, tubeTop - 36);
      ctx.restore();
    }
  }

  function drawPlayer() {
    const p = state.player;
    const bob = Math.sin(p.walkCycle * 2) * 2.5 + Math.sin(state.worldTime * 3) * 1.2;
    const drawY = p.y - p.z;

    // Ground shadow shrinks with jump height
    const shadowScale = Math.max(0.55, 1 - p.z * 0.008);
    ctx.fillStyle = 'rgba(28, 15, 8, 0.38)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 4, 20 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(p.x, drawY + bob);
    ctx.scale(p.facing, 1);

    // Legs / stride
    const stride = Math.sin(p.walkCycle) * 7;
    ctx.strokeStyle = '#33231c';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -18);
    ctx.lineTo(-4 - stride, -2);
    ctx.moveTo(4, -18);
    ctx.lineTo(4 + stride, -2);
    ctx.stroke();

    // Brass barometric backpack canister
    ctx.fillStyle = '#c89b49';
    roundRect(ctx, -18, -46, 11, 24, 4);
    ctx.fill();
    ctx.fillStyle = '#58c4b8';
    ctx.fillRect(-15, -38, 5, 11);

    // Surveyor cloak / tunic
    const cloakGrad = ctx.createLinearGradient(-12, -50, 14, -16);
    cloakGrad.addColorStop(0, '#3a5f66');
    cloakGrad.addColorStop(1, '#243c41');
    ctx.fillStyle = cloakGrad;
    ctx.beginPath();
    ctx.moveTo(-11, -48);
    ctx.lineTo(10, -48);
    ctx.lineTo(14, -16);
    ctx.lineTo(-14, -16);
    ctx.closePath();
    ctx.fill();

    // Brass shoulder trim
    ctx.strokeStyle = '#d4a656';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, -46);
    ctx.lineTo(10, -46);
    ctx.stroke();

    // Head
    ctx.fillStyle = '#f0d2b0';
    ctx.beginPath();
    ctx.arc(1, -59, 10, 0, Math.PI * 2);
    ctx.fill();

    // Hood / surveyor cap
    ctx.fillStyle = '#7d4628';
    ctx.beginPath();
    ctx.arc(0, -61, 11, Math.PI * 1.05, Math.PI * 2.02);
    ctx.lineTo(13, -59);
    ctx.lineTo(-11, -59);
    ctx.closePath();
    ctx.fill();

    // Glowing visor/eye dot
    ctx.fillStyle = '#58c4b8';
    ctx.beginPath();
    ctx.arc(6, -59, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawParticles() {
    // Foot puffs
    for (const f of footPuffs) {
      ctx.fillStyle = `rgba(229, 194, 146, ${f.life * 0.45})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ambient sunlit dust motes
    for (const m of dustMotes) {
      ctx.fillStyle = `rgba(255, 232, 188, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  function render() {
    ctx.save();
    ctx.fillStyle = '#1e1612';
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);

    ctx.translate(offsetX, offsetY);
    ctx.scale(viewScale, viewScale);

    drawSkyAndBackdrop();
    drawSandstoneCourt();
    drawVerticalShaft();

    // Depth-sort nodes and player by Y coordinate
    const drawables = [
      ...state.nodes.map((n) => ({ y: n.y, draw: () => drawBarometricNode(n) })),
      { y: state.player.y, draw: drawPlayer },
    ];
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    drawParticles();

    // Pause / End overlays
    if (state.paused || state.gameOver || state.victory) {
      ctx.fillStyle = 'rgba(18, 12, 9, 0.56)';
      ctx.fillRect(0, 0, WORLD.width, WORLD.height);
      ctx.fillStyle = state.victory ? '#72f2bd' : state.gameOver ? '#ff7a59' : '#f5e6cc';
      ctx.font = '700 34px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const title = state.victory
        ? `LEVEL ${state.level} COMPLETE`
        : state.gameOver
          ? 'TIME EXPIRED'
          : 'PAUSED';
      ctx.fillText(title, WORLD.width * 0.5, WORLD.height * 0.48);
      if (state.victory) {
        ctx.fillStyle = '#f5e6cc';
        ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(
          `Score: ${state.score}  ·  Level ${state.unlockedLevel} Unlocked  ·  Press N for Next Level or R to Restart`,
          WORLD.width * 0.5,
          WORLD.height * 0.55
        );
      } else if (state.gameOver) {
        ctx.fillStyle = '#f5e6cc';
        ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(`Final Score: ${state.score}  ·  Press R to Restart`, WORLD.width * 0.5, WORLD.height * 0.55);
      }
    }

    ctx.restore();
  }

  // --- Main Loop ---
  let lastTs = 0;
  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  resetGame();
  requestAnimationFrame(loop);
})();
