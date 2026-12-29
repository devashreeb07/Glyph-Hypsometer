(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hudElevation = document.getElementById("hud-elevation");
  const hudGlyphs = document.getElementById("hud-glyphs");

  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    elevation: 0,
    glyphs: 0,
    elapsed: 0,
    lastTime: 0,
  };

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
  }

  function update(dt) {
    state.elapsed += dt;
  }

  function drawGrid() {
    const step = 48;
    ctx.strokeStyle = "rgba(76, 201, 166, 0.06)";
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let x = 0; x <= state.width; x += step) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, state.height);
    }
    for (let y = 0; y <= state.height; y += step) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(state.width, y + 0.5);
    }

    ctx.stroke();
  }

  function render() {
    ctx.clearRect(0, 0, state.width, state.height);

    // Subtle background grid
    drawGrid();

    // Center initialization badge
    const cx = state.width / 2;
    const cy = state.height / 2;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#e6edf3";
    ctx.font = '600 28px "Segoe UI", system-ui, sans-serif';
    ctx.fillText("GLYPH HYPSOMETER", cx, cy - 12);

    ctx.fillStyle = "#8b9bb0";
    ctx.font = '400 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText("Phase 1 Initialized — Canvas Ready", cx, cy + 20);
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
    resize();
    updateHUD();
    window.addEventListener("resize", resize);
    requestAnimationFrame(loop);
  }

  init();
})();
