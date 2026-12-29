(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const hudElevation = document.getElementById("hud-elevation");
  const hudGlyphs = document.getElementById("hud-glyphs");
  const hudLevel = document.getElementById("hud-level");

  const mainMenu = document.getElementById("main-menu");
  const instructionsModal = document.getElementById("instructions-modal");
  const btnPlay = document.getElementById("btn-play");
  const btnInstructions = document.getElementById("btn-instructions");
  const btnBack = document.getElementById("btn-back");
  const btnMenu = document.getElementById("btn-menu");
  const levelCards = document.querySelectorAll(".level-card");

  const state = {
    mode: "menu",
    selectedLevel: 1,
    maxElevation: 100,
    width: 0,
    height: 0,
    dpr: 1,
    elevation: 0,
    glyphs: 0,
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

  function updateHUD() {
    hudElevation.textContent = `${Math.round(state.elevation)} m`;
    hudGlyphs.textContent = `${state.glyphs}`;
    hudLevel.textContent = `${state.selectedLevel}`;
  }

  function showMenu() {
    state.mode = "menu";
    mainMenu.classList.remove("hidden");
    instructionsModal.classList.add("hidden");
    hud.classList.add("hidden");
  }

  function showInstructions() {
    mainMenu.classList.add("hidden");
    instructionsModal.classList.remove("hidden");
  }

  function startGame() {
    state.mode = "playing";
    state.elevation = 0;
    state.glyphs = 0;
    mainMenu.classList.add("hidden");
    instructionsModal.classList.add("hidden");
    hud.classList.remove("hidden");
    updateHUD();
  }

  function bindMenuEvents() {
    btnPlay.addEventListener("click", startGame);
    btnInstructions.addEventListener("click", showInstructions);
    btnBack.addEventListener("click", showMenu);
    btnMenu.addEventListener("click", showMenu);

    levelCards.forEach((card) => {
      card.addEventListener("click", () => {
        levelCards.forEach((c) => c.classList.remove("active"));
        card.classList.add("active");
        state.selectedLevel = Number(card.dataset.level) || 1;
        state.maxElevation = Number(card.dataset.max) || 100;
        updateHUD();
      });
    });
  }

  function update(dt) {
    state.elapsed += dt;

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
    skyGrad.addColorStop(0.0, "#1d1424");
    skyGrad.addColorStop(0.28, "#4b2630");
    skyGrad.addColorStop(0.58, "#a85636");
    skyGrad.addColorStop(0.82, "#df964f");
    skyGrad.addColorStop(1.0, "#f5c97a");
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

    // Floating desert dust motes
    for (const mote of state.dust) {
      ctx.fillStyle = `rgba(255, 224, 170, ${mote.alpha})`;
      ctx.beginPath();
      ctx.arc(mote.x * w, mote.y * h, mote.size, 0, Math.PI * 2);
      ctx.fill();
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
  }

  function render() {
    const { width: w, height: h } = state;
    ctx.clearRect(0, 0, w, h);

    drawSky(w, h);
    drawMesas(w, h);
    drawDunes(w, h);
    drawAncientRuins(w, h);
    drawMonolith(w, h);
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
    resize();
    updateHUD();
    bindMenuEvents();
    window.addEventListener("resize", resize);
    requestAnimationFrame(loop);
  }

  init();
})();
