'use strict';

// Lightweight canvas particle layer for Phase 3 win confetti / gold burst & lose sparks.
// Uses requestAnimationFrame, caps particle count, scales for devicePixelRatio, respects
// prefers-reduced-motion, and stops its loop completely whenever idle or cleared.
(function () {
  const MAX_PARTICLES = 140;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  const CONFETTI_COLORS = ['#f2c14e', '#7be0d6', '#fff3d6', '#9b74e8', '#f29bc5'];
  const SPARK_COLORS = ['#7be0d6', '#fff3d6', '#f2c14e', '#e48fb9'];

  let canvas = null;
  let ctx = null;
  let width = 0;
  let height = 0;
  let particles = [];
  let rafId = null;
  let lastTimestamp = 0;

  function prefersReducedMotion() {
    return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function init(canvasEl) {
    canvas = canvasEl || document.getElementById('fx-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
  }

  function addParticle(p) {
    if (particles.length >= MAX_PARTICLES) {
      particles.shift();
    }
    particles.push(p);
  }

  function startLoop() {
    if (rafId !== null || !ctx) return;
    lastTimestamp = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function stop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    particles = [];
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
    }
  }

  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
    lastTimestamp = now;

    ctx.clearRect(0, 0, width, height);

    const alive = [];
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) continue;

      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt;

      if (p.swayAmp) {
        p.x += Math.sin(p.age * p.swayFreq + p.swayPhase) * p.swayAmp * dt;
      }

      const progress = p.age / p.life;
      const alpha = progress > 0.7 ? Math.max(0, 1 - (progress - 0.7) / 0.3) : 1;

      ctx.save();
      ctx.globalAlpha = alpha * p.opacity;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.shape === 'confetti') {
        const tilt = Math.cos(p.age * p.flipSpeed + p.swayPhase);
        ctx.fillRect(-p.size * 0.5, -p.size * 0.3 * tilt, p.size, p.size * 0.6 * Math.max(0.25, Math.abs(tilt)));
      } else if (p.shape === 'star') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Spark diamond
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.45, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.45, 0);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
      alive.push(p);
    }

    particles = alive;

    if (particles.length === 0) {
      rafId = null;
      ctx.clearRect(0, 0, width, height);
      return;
    }

    rafId = requestAnimationFrame(tick);
  }

  function burstWin(originX, originY) {
    if (prefersReducedMotion() || !ctx) return;
    resizeCanvas();
    const ox = typeof originX === 'number' ? originX : width * 0.5;
    const oy = typeof originY === 'number' ? originY : height * 0.36;

    // Gold radial burst from the ball
    for (let i = 0; i < 36; i++) {
      const angle = (Math.PI * 2 * i) / 36 + (Math.random() - 0.5) * 0.18;
      const speed = 130 + Math.random() * 210;
      addParticle({
        shape: 'star',
        x: ox,
        y: oy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 90,
        drag: 0.96,
        size: 4 + Math.random() * 5,
        rot: 0,
        vRot: 0,
        color: i % 3 === 0 ? '#fff3d6' : '#f2c14e',
        opacity: 0.95,
        age: 0,
        life: 0.9 + Math.random() * 0.6,
      });
    }

    // Confetti shower
    for (let i = 0; i < 64; i++) {
      const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 2.1;
      const speed = 180 + Math.random() * 300;
      addParticle({
        shape: 'confetti',
        x: ox + (Math.random() - 0.5) * 60,
        y: oy + (Math.random() - 0.5) * 30,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        gravity: 340,
        drag: 0.985,
        size: 8 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 9,
        swayAmp: 24 + Math.random() * 26,
        swayFreq: 3 + Math.random() * 3,
        swayPhase: Math.random() * Math.PI * 2,
        flipSpeed: 6 + Math.random() * 6,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        opacity: 0.95,
        age: 0,
        life: 1.7 + Math.random() * 1.0,
      });
    }

    startLoop();
  }

  function burstSparks(originX, originY) {
    if (prefersReducedMotion() || !ctx) return;
    resizeCanvas();
    const ox = typeof originX === 'number' ? originX : width * 0.5;
    const oy = typeof originY === 'number' ? originY : height * 0.36;

    for (let i = 0; i < 65; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 140 + Math.random() * 320;
      addParticle({
        shape: 'spark',
        x: ox + (Math.random() - 0.5) * 32,
        y: oy + (Math.random() - 0.5) * 32,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        gravity: 260,
        drag: 0.955,
        size: 4 + Math.random() * 6,
        rot: angle,
        vRot: (Math.random() - 0.5) * 10,
        color: SPARK_COLORS[i % SPARK_COLORS.length],
        opacity: 0.95,
        age: 0,
        life: 0.8 + Math.random() * 0.75,
      });
    }

    startLoop();
  }

  function isRunning() {
    return rafId !== null;
  }

  function getParticleCount() {
    return particles.length;
  }

  window.OrbParticles = {
    init,
    burstWin,
    burstSparks,
    stop,
    isRunning,
    getParticleCount,
  };
})();
