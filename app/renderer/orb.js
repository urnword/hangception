'use strict';

// Minimal WebGL particle sphere orb with Canvas 2D fallback (DESIGN_V2 section 5).
// Zero external libraries, zero CDN, capped DPR <= 2, pauses when hidden or off-screen,
// respects prefers-reduced-motion, and smoothly eases all state and parameter transitions.
(function () {
  const STATES = [
    'idle',
    'thinking',
    'asking',
    'waiting',
    'guessing',
    'win',
    'lose',
    'inconsistent',
  ];

  const WEBGL_PARTICLE_COUNT = 2800;
  const CANVAS2D_PARTICLE_COUNT = 960;

  // Palette RGB in 0..1: --accent #7be0d6, --warn #f2c14e
  const COLOR_ACCENT = [123 / 255, 224 / 255, 214 / 255];
  const COLOR_WARN = [242 / 255, 193 / 255, 78 / 255];

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  const VERTEX_SHADER_SRC = `
    precision mediump float;

    attribute vec3 aBasePos;
    attribute vec4 aRand;

    uniform float uRotY;
    uniform float uRotX;
    uniform float uSwirl;
    uniform float uNoiseTime;
    uniform float uFocus;
    uniform float uSpeak;
    uniform float uStrain;
    uniform float uContract;
    uniform float uDisperse;
    uniform float uBreath;
    uniform float uBrightness;
    uniform float uFlicker;
    uniform float uReduced;
    uniform float uPointScale;
    uniform vec3 uColorAccent;
    uniform vec3 uColorWarn;

    varying float vAlpha;
    varying vec3 vColor;

    vec3 flowNoise(vec3 p, float t, float phase) {
      float nx = sin(p.y * 2.7 + t * 1.15 + phase) * cos(p.z * 2.1 - t * 0.82);
      float ny = sin(p.z * 2.5 - t * 1.05 + phase * 0.7) * cos(p.x * 2.3 + t * 0.74);
      float nz = sin(p.x * 2.9 + t * 0.93 - phase * 0.5) * cos(p.y * 2.0 - t * 0.91);
      return vec3(nx, ny, nz);
    }

    void main() {
      float f = clamp(uFocus, 0.0, 1.0);
      float activeMotion = 1.0 - uReduced;

      // Focus maps 0 (wide diffuse noisy cloud) -> 1 (tight dense calm sphere)
      float baseRadius = mix(0.84, 0.48, f);
      float shellSpread = mix(0.32, 0.032, f) * aRand.x;
      float noiseAmp = mix(0.24, 0.026, f) * (1.0 - 0.68 * uContract);

      vec3 dir = aBasePos;
      vec3 noiseVec = flowNoise(dir, uNoiseTime, aRand.y);

      float radius = baseRadius + shellSpread;

      // Contraction (guessing / win core peak) & breathing / speak pulse
      float contractScale = mix(1.0, 0.30, uContract * activeMotion);
      float pulseScale = 1.0 + (uBreath + uSpeak * 0.13) * activeMotion;
      radius *= contractScale * pulseScale;

      // Subtle strain instability
      float jitter = sin(uNoiseTime * 10.5 + aRand.y * 17.0) * 0.024 * uStrain * activeMotion;
      vec3 pos = dir * (radius + jitter) + noiseVec * noiseAmp;

      // Lose dispersion: coherence drops, particles drift apart into a loose faint cloud
      if (uDisperse > 0.001) {
        float da = aRand.w;
        vec3 drift = normalize(dir + vec3(cos(da), sin(da * 1.3), sin(da * 0.7)) * 0.65);
        pos += drift * uDisperse * (0.42 + 0.52 * abs(aRand.x));
      }

      // Tangential swirl + slow Y rotation + gentle X tilt
      float swirlOffset = uSwirl * (0.35 + 0.65 * (1.0 - abs(dir.y)));
      float ay = uRotY + swirlOffset;
      float cy = cos(ay);
      float sy = sin(ay);
      vec3 r1 = vec3(pos.x * cy + pos.z * sy, pos.y, -pos.x * sy + pos.z * cy);

      float cx = cos(uRotX);
      float sx = sin(uRotX);
      vec3 r2 = vec3(r1.x, r1.y * cx - r1.z * sx, r1.y * sx + r1.z * cx);

      // Perspective projection
      float camDist = 3.05;
      float zDepth = camDist - r2.z;
      float persp = 1.92 / max(zDepth, 0.6);

      gl_Position = vec4(r2.xy * persp, 0.0, 1.0);

      // Depth fade (front crisp, back soft)
      float depth = clamp((r2.z + 1.1) / 2.2, 0.0, 1.0);
      float depthFade = mix(0.18, 1.0, depth);

      // Brightness & alpha driven by focus, speak, contraction, lose dispersion, inconsistent flicker
      float focusAlpha = mix(0.34, 0.84, f);
      float alpha = focusAlpha * depthFade;
      alpha *= (1.0 + uBrightness * 0.65 + uSpeak * 0.24 * activeMotion);
      alpha *= mix(1.0, 0.24, uDisperse);
      alpha *= uFlicker;

      // Color shifts smoothly from --accent toward --warn with strain
      vec3 baseCol = mix(uColorAccent, uColorWarn, clamp(uStrain, 0.0, 1.0));
      float coreLift = clamp((f * 0.32 + uBrightness * 0.45) * depth, 0.0, 0.55);
      vColor = mix(baseCol, vec3(0.90, 0.97, 0.99), coreLift);
      vAlpha = clamp(alpha, 0.0, 0.96);

      float sizeBase = mix(2.2, 2.75, f) * aRand.z;
      float contractShrink = mix(1.0, 0.78, uContract * activeMotion);
      gl_PointSize = clamp(sizeBase * (0.65 + 0.52 * depth) * persp * uPointScale * contractShrink, 1.2, 11.0);
    }
  `;

  const FRAGMENT_SHADER_SRC = `
    precision mediump float;

    varying float vAlpha;
    varying vec3 vColor;

    void main() {
      vec2 d = gl_PointCoord - vec2(0.5);
      float dist = length(d);
      if (dist > 0.5) discard;

      float softEdge = smoothstep(0.5, 0.06, dist);
      float core = exp(-dist * dist * 11.0);
      float mask = mix(softEdge, core, 0.45);
      gl_FragColor = vec4(vColor, vAlpha * mask);
    }
  `;

  function clamp01(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return 0;
    return n < 0 ? 0 : n > 1 ? 1 : n;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeOutCubic(t) {
    const inv = 1 - clamp01(t);
    return 1 - inv * inv * inv;
  }

  function prefersReducedMotion() {
    return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  }

  // Deterministic pseudo-random helper for consistent, clean sphere seeding
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generateSphereData(count) {
    const rand = mulberry32(42197);
    const positions = new Float32Array(count * 3);
    const randoms = new Float32Array(count * 4);
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < count; i++) {
      const yBase = 1 - (i / Math.max(1, count - 1)) * 2;
      const radiusAtY = Math.sqrt(Math.max(0, 1 - yBase * yBase));
      const theta = goldenAngle * i + (rand() - 0.5) * 0.24;

      let nx = Math.cos(theta) * radiusAtY;
      let ny = yBase + (rand() - 0.5) * 0.05;
      let nz = Math.sin(theta) * radiusAtY;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const pIdx = i * 3;
      positions[pIdx] = nx;
      positions[pIdx + 1] = ny;
      positions[pIdx + 2] = nz;

      // Approximate bell-shaped radial jitter in -1..1
      const radialJitter = (rand() + rand() + rand()) / 1.5 - 1.0;
      const phase = rand() * Math.PI * 2;
      const sizeWeight = 0.65 + rand() * 0.8;
      const driftAngle = rand() * Math.PI * 2;

      const rIdx = i * 4;
      randoms[rIdx] = radialJitter;
      randoms[rIdx + 1] = phase;
      randoms[rIdx + 2] = sizeWeight;
      randoms[rIdx + 3] = driftAngle;
    }

    return { positions, randoms, count };
  }

  function compileShader(gl, type, src) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('[orb] Shader compile error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;

    const prog = gl.createProgram();
    if (!prog) return null;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('[orb] Program link error:', gl.getProgramInfoLog(prog));
      gl.deleteProgram(prog);
      return null;
    }
    return prog;
  }

  // ---- Singleton orb stage ----
  const stageEl = document.createElement('div');
  stageEl.className = 'orb-stage';
  stageEl.setAttribute('aria-hidden', 'true');

  const glowEl = document.createElement('div');
  glowEl.className = 'orb-glow';

  const canvas = document.createElement('canvas');
  canvas.className = 'orb-canvas';

  const overlaySvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  overlaySvg.setAttribute('class', 'orb-overlay');
  overlaySvg.setAttribute('viewBox', '0 0 320 320');
  overlaySvg.setAttribute('aria-hidden', 'true');

  const rippleCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  rippleCircle.setAttribute('class', 'orb-ripple');
  rippleCircle.setAttribute('cx', '160');
  rippleCircle.setAttribute('cy', '160');
  rippleCircle.setAttribute('r', '14');
  rippleCircle.setAttribute('fill', 'none');
  rippleCircle.setAttribute('stroke', '#7be0d6');
  rippleCircle.setAttribute('stroke-width', '1.6');
  rippleCircle.style.opacity = '0';

  const attemptRingGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  attemptRingGroup.setAttribute('class', 'attempt-ring');

  overlaySvg.appendChild(rippleCircle);
  overlaySvg.appendChild(attemptRingGroup);

  stageEl.appendChild(glowEl);
  stageEl.appendChild(canvas);
  stageEl.appendChild(overlaySvg);

  // Renderer state
  let mode = 'none'; // 'webgl' | '2d' | 'none'
  let gl = null;
  let glProgram = null;
  let glUniforms = null;
  let glAttribs = null;
  let glBuffers = null;
  let ctx2d = null;
  let sphere2d = null;

  let cssWidth = 300;
  let cssHeight = 300;
  let dpr = 1;
  let mounted = false;
  let visible = false;
  let rafId = null;
  let lastFrameMs = 0;

  // Logical state & targets
  let stateName = 'idle';
  let stateElapsed = 0;
  let winRippleActive = false;

  const target = {
    focus: 0.46,
    energy: 0.16,
    speak: 0.0,
    strain: 0.0,
    contract: 0.0,
  };

  const live = {
    focus: 0.46,
    energy: 0.16,
    speak: 0.0,
    strain: 0.0,
    focusDip: 0.0,
    contract: 0.0,
    disperse: 0.0,
    brightness: 0.0,
    flicker: 1.0,
    swirlRate: 0.0,
  };

  // Integrated continuous phases (never jump when speed/energy changes)
  let rotY = 0;
  let rotX = 0.18;
  let tiltPhase = 0;
  let noiseTime = 0;
  let swirlPhase = 0;
  let breathPhase = 0;
  let flickerPhase = 0;

  function initWebGL() {
    const opts = {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
      premultipliedAlpha: true,
    };

    const context =
      canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
    if (!context) return false;

    const prog = createProgram(context, VERTEX_SHADER_SRC, FRAGMENT_SHADER_SRC);
    if (!prog) return false;

    const data = generateSphereData(WEBGL_PARTICLE_COUNT);

    const posBuf = context.createBuffer();
    context.bindBuffer(context.ARRAY_BUFFER, posBuf);
    context.bufferData(context.ARRAY_BUFFER, data.positions, context.STATIC_DRAW);

    const randBuf = context.createBuffer();
    context.bindBuffer(context.ARRAY_BUFFER, randBuf);
    context.bufferData(context.ARRAY_BUFFER, data.randoms, context.STATIC_DRAW);

    gl = context;
    glProgram = prog;
    glBuffers = { posBuf, randBuf, count: data.count };

    glAttribs = {
      aBasePos: gl.getAttribLocation(prog, 'aBasePos'),
      aRand: gl.getAttribLocation(prog, 'aRand'),
    };

    glUniforms = {
      uRotY: gl.getUniformLocation(prog, 'uRotY'),
      uRotX: gl.getUniformLocation(prog, 'uRotX'),
      uSwirl: gl.getUniformLocation(prog, 'uSwirl'),
      uNoiseTime: gl.getUniformLocation(prog, 'uNoiseTime'),
      uFocus: gl.getUniformLocation(prog, 'uFocus'),
      uSpeak: gl.getUniformLocation(prog, 'uSpeak'),
      uStrain: gl.getUniformLocation(prog, 'uStrain'),
      uContract: gl.getUniformLocation(prog, 'uContract'),
      uDisperse: gl.getUniformLocation(prog, 'uDisperse'),
      uBreath: gl.getUniformLocation(prog, 'uBreath'),
      uBrightness: gl.getUniformLocation(prog, 'uBrightness'),
      uFlicker: gl.getUniformLocation(prog, 'uFlicker'),
      uReduced: gl.getUniformLocation(prog, 'uReduced'),
      uPointScale: gl.getUniformLocation(prog, 'uPointScale'),
      uColorAccent: gl.getUniformLocation(prog, 'uColorAccent'),
      uColorWarn: gl.getUniformLocation(prog, 'uColorWarn'),
    };

    gl.useProgram(glProgram);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, glBuffers.posBuf);
    gl.enableVertexAttribArray(glAttribs.aBasePos);
    gl.vertexAttribPointer(glAttribs.aBasePos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, glBuffers.randBuf);
    gl.enableVertexAttribArray(glAttribs.aRand);
    gl.vertexAttribPointer(glAttribs.aRand, 4, gl.FLOAT, false, 0, 0);

    mode = 'webgl';
    return true;
  }

  function initCanvas2D() {
    const context = canvas.getContext('2d');
    if (!context) return false;
    ctx2d = context;
    sphere2d = generateSphereData(CANVAS2D_PARTICLE_COUNT);
    mode = '2d';
    return true;
  }

  function ensureRenderer() {
    if (mode !== 'none') return;
    if (!initWebGL()) {
      initCanvas2D();
    }
  }

  function resize() {
    if (!mounted) return;
    const rect = stageEl.getBoundingClientRect();
    const w = Math.max(120, Math.round(rect.width || 300));
    const h = Math.max(120, Math.round(rect.height || 300));
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

    if (w === cssWidth && h === cssHeight && nextDpr === dpr && canvas.width > 0) {
      return;
    }

    cssWidth = w;
    cssHeight = h;
    dpr = nextDpr;
    canvas.width = Math.max(1, Math.round(cssWidth * dpr));
    canvas.height = Math.max(1, Math.round(cssHeight * dpr));

    if (mode === 'webgl' && gl) {
      gl.viewport(0, 0, canvas.width, canvas.height);
    } else if (mode === '2d' && ctx2d) {
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function shouldRun() {
    return mounted && visible && !document.hidden;
  }

  function startLoop() {
    if (rafId !== null || !shouldRun()) return;
    ensureRenderer();
    resize();
    lastFrameMs = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function updateRunningState() {
    if (shouldRun()) {
      startLoop();
    } else {
      stopLoop();
    }
  }

  function smoothApproach(current, goal, dt, tau) {
    const alpha = 1 - Math.exp(-dt / Math.max(0.01, tau));
    return current + (goal - current) * alpha;
  }

  function updateGlow(effFocus) {
    const r = Math.round(lerp(COLOR_ACCENT[0], COLOR_WARN[0], live.strain) * 255);
    const g = Math.round(lerp(COLOR_ACCENT[1], COLOR_WARN[1], live.strain) * 255);
    const b = Math.round(lerp(COLOR_ACCENT[2], COLOR_WARN[2], live.strain) * 255);

    const reduced = prefersReducedMotion();
    const baseOpacity = lerp(0.11, 0.23, effFocus);
    const opacity =
      baseOpacity *
      (1 + live.brightness * 0.55 + (reduced ? 0 : live.speak * 0.25)) *
      lerp(1, 0.28, live.disperse) *
      live.flicker;

    const scale =
      lerp(1.08, 0.78, effFocus) *
      lerp(1, 0.56, reduced ? 0 : live.contract) *
      (1 + (reduced ? 0 : live.speak * 0.08));

    glowEl.style.background = `radial-gradient(circle, rgba(${r}, ${g}, ${b}, ${opacity.toFixed(
      3
    )}) 0%, rgba(${r}, ${g}, ${b}, ${(opacity * 0.34).toFixed(3)}) 42%, rgba(${r}, ${g}, ${b}, 0) 70%)`;
    glowEl.style.transform = `scale(${scale.toFixed(3)})`;
  }

  function updateWinRipple(reduced) {
    if (!winRippleActive || reduced) {
      rippleCircle.style.opacity = '0';
      return;
    }

    const rippleStart = 0.44;
    const rippleDur = 1.18;
    const t = (stateElapsed - rippleStart) / rippleDur;

    if (t < 0) {
      rippleCircle.style.opacity = '0';
      return;
    }

    if (t >= 1) {
      winRippleActive = false;
      rippleCircle.style.opacity = '0';
      return;
    }

    const eased = easeOutCubic(t);
    const radius = lerp(16, 146, eased);
    const opacity = (1 - t) * (1 - t) * 0.85;
    const strokeWidth = lerp(2.0, 0.7, eased);

    rippleCircle.setAttribute('r', radius.toFixed(2));
    rippleCircle.setAttribute('stroke-width', strokeWidth.toFixed(2));
    rippleCircle.style.opacity = opacity.toFixed(3);
  }

  function renderWebGL(effFocus, breathDelta, reduced) {
    if (!gl || !glProgram) return;

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(glProgram);

    const pointScale = (Math.min(cssWidth, cssHeight) / 300) * dpr;

    gl.uniform1f(glUniforms.uRotY, rotY);
    gl.uniform1f(glUniforms.uRotX, rotX);
    gl.uniform1f(glUniforms.uSwirl, swirlPhase);
    gl.uniform1f(glUniforms.uNoiseTime, noiseTime);
    gl.uniform1f(glUniforms.uFocus, effFocus);
    gl.uniform1f(glUniforms.uSpeak, live.speak);
    gl.uniform1f(glUniforms.uStrain, live.strain);
    gl.uniform1f(glUniforms.uContract, live.contract);
    gl.uniform1f(glUniforms.uDisperse, live.disperse);
    gl.uniform1f(glUniforms.uBreath, breathDelta);
    gl.uniform1f(glUniforms.uBrightness, live.brightness);
    gl.uniform1f(glUniforms.uFlicker, live.flicker);
    gl.uniform1f(glUniforms.uReduced, reduced ? 1.0 : 0.0);
    gl.uniform1f(glUniforms.uPointScale, pointScale);
    gl.uniform3f(glUniforms.uColorAccent, COLOR_ACCENT[0], COLOR_ACCENT[1], COLOR_ACCENT[2]);
    gl.uniform3f(glUniforms.uColorWarn, COLOR_WARN[0], COLOR_WARN[1], COLOR_WARN[2]);

    gl.drawArrays(gl.POINTS, 0, glBuffers.count);
  }

  function renderCanvas2D(effFocus, breathDelta, reduced) {
    if (!ctx2d || !sphere2d) return;

    ctx2d.clearRect(0, 0, cssWidth, cssHeight);
    ctx2d.save();
    ctx2d.globalCompositeOperation = 'lighter';

    const halfW = cssWidth * 0.5;
    const halfH = cssHeight * 0.5;
    const scaleXY = Math.min(halfW, halfH);
    const activeMotion = reduced ? 0 : 1;

    const baseRadius = lerp(0.84, 0.48, effFocus);
    const spreadAmp = lerp(0.32, 0.032, effFocus);
    const noiseAmp = lerp(0.24, 0.026, effFocus) * (1 - 0.68 * live.contract);
    const contractScale = lerp(1.0, 0.30, live.contract * activeMotion);
    const pulseScale = 1 + (breathDelta + live.speak * 0.13) * activeMotion;

    const cx = Math.cos(rotX);
    const sx = Math.sin(rotX);

    const rBase = Math.round(lerp(COLOR_ACCENT[0], COLOR_WARN[0], live.strain) * 255);
    const gBase = Math.round(lerp(COLOR_ACCENT[1], COLOR_WARN[1], live.strain) * 255);
    const bBase = Math.round(lerp(COLOR_ACCENT[2], COLOR_WARN[2], live.strain) * 255);
    const fillBase = `rgb(${rBase},${gBase},${bBase})`;

    const { positions, randoms, count } = sphere2d;
    const focusAlpha = lerp(0.28, 0.78, effFocus);
    const alphaMul =
      focusAlpha *
      (1 + live.brightness * 0.65 + live.speak * 0.24 * activeMotion) *
      lerp(1, 0.24, live.disperse) *
      live.flicker;

    ctx2d.fillStyle = fillBase;

    for (let i = 0; i < count; i++) {
      const pIdx = i * 3;
      const rIdx = i * 4;
      const dx = positions[pIdx];
      const dy = positions[pIdx + 1];
      const dz = positions[pIdx + 2];

      const rJit = randoms[rIdx];
      const phase = randoms[rIdx + 1];
      const sizeW = randoms[rIdx + 2];
      const da = randoms[rIdx + 3];

      const nx = Math.sin(dy * 2.7 + noiseTime * 1.15 + phase) * Math.cos(dz * 2.1 - noiseTime * 0.82);
      const ny = Math.sin(dz * 2.5 - noiseTime * 1.05 + phase * 0.7) * Math.cos(dx * 2.3 + noiseTime * 0.74);
      const nz = Math.sin(dx * 2.9 + noiseTime * 0.93 - phase * 0.5) * Math.cos(dy * 2.0 - noiseTime * 0.91);

      const jitter = Math.sin(noiseTime * 10.5 + phase * 17.0) * 0.024 * live.strain * activeMotion;
      const radius = (baseRadius + spreadAmp * rJit) * contractScale * pulseScale + jitter;

      let px = dx * radius + nx * noiseAmp;
      let py = dy * radius + ny * noiseAmp;
      let pz = dz * radius + nz * noiseAmp;

      if (live.disperse > 0.001) {
        let vx = dx + Math.cos(da) * 0.65;
        let vy = dy + Math.sin(da * 1.3) * 0.65;
        let vz = dz + Math.sin(da * 0.7) * 0.65;
        const vLen = Math.hypot(vx, vy, vz) || 1;
        const dist = live.disperse * (0.42 + 0.52 * Math.abs(rJit));
        px += (vx / vLen) * dist;
        py += (vy / vLen) * dist;
        pz += (vz / vLen) * dist;
      }

      const ay = rotY + swirlPhase * (0.35 + 0.65 * (1 - Math.abs(dy)));
      const cy = Math.cos(ay);
      const sy = Math.sin(ay);
      const rx1 = px * cy + pz * sy;
      const rz1 = -px * sy + pz * cy;

      const ry2 = py * cx - rz1 * sx;
      const rz2 = py * sx + rz1 * cx;

      const persp = 1.92 / Math.max(3.05 - rz2, 0.6);
      const sx2d = halfW + rx1 * persp * scaleXY;
      const sy2d = halfH - ry2 * persp * scaleXY;

      const depth = clamp01((rz2 + 1.1) / 2.2);
      const alpha = Math.min(0.95, alphaMul * lerp(0.18, 1.0, depth));
      const dotR = Math.max(0.7, lerp(1.0, 1.35, effFocus) * sizeW * (0.65 + 0.5 * depth) * persp * (scaleXY / 150));

      ctx2d.globalAlpha = alpha;
      ctx2d.beginPath();
      ctx2d.arc(sx2d, sy2d, dotR, 0, Math.PI * 2);
      ctx2d.fill();
    }

    ctx2d.restore();
  }

  function tick(nowMs) {
    if (!shouldRun()) {
      rafId = null;
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;
    stateElapsed += dt;

    const reduced = prefersReducedMotion();

    // State-driven envelopes (smoothly eased; zero hard jumps)
    let focusDipGoal = 0.0;
    let contractGoal = 0.0;
    let disperseGoal = 0.0;
    let brightnessGoal = 0.0;
    let swirlRateGoal = 0.0;
    let flickerGoal = 1.0;
    let breathAmp = 0.0;
    let breathFreq = 1.0;

    if (stateName === 'idle') {
      breathAmp = 0.022;
      breathFreq = 1.08;
    } else if (stateName === 'thinking') {
      focusDipGoal = -0.14;
      swirlRateGoal = reduced ? 0.14 : 0.72;
    } else if (stateName === 'asking') {
      breathAmp = 0.008;
      breathFreq = 1.25;
    } else if (stateName === 'waiting') {
      breathAmp = 0.015;
      breathFreq = 0.96;
    } else if (stateName === 'guessing') {
      contractGoal = target.contract;
      if (reduced) {
        brightnessGoal = 0.22;
      } else {
        brightnessGoal = 0.56;
        swirlRateGoal = 0.18;
        breathAmp = 0.014;
        breathFreq = 1.65;
      }
    } else if (stateName === 'win') {
      if (reduced) {
        brightnessGoal = 0.24;
      } else if (stateElapsed < 0.44) {
        contractGoal = 1.0;
        brightnessGoal = 0.85;
      } else if (stateElapsed < 1.65) {
        contractGoal = 0.0;
        brightnessGoal = 0.28;
      } else {
        contractGoal = 0.0;
        brightnessGoal = 0.14;
        breathAmp = 0.012;
        breathFreq = 0.85;
      }
    } else if (stateName === 'lose') {
      disperseGoal = 1.0;
      brightnessGoal = -0.18;
    } else if (stateName === 'inconsistent') {
      if (!reduced) {
        flickerPhase += dt;
        const wave =
          0.88 +
          0.09 * Math.sin(flickerPhase * 5.2) +
          0.05 * Math.sin(flickerPhase * 11.7 + 1.1);
        flickerGoal = clamp01(wave);
      }
    }

    // Smooth exponential easing (300-800 ms feel; speak responds slightly faster)
    live.focus = smoothApproach(live.focus, target.focus, dt, 0.24);
    live.energy = smoothApproach(live.energy, target.energy, dt, 0.22);
    live.speak = smoothApproach(live.speak, target.speak, dt, 0.085);
    live.strain = smoothApproach(live.strain, target.strain, dt, 0.26);

    live.focusDip = smoothApproach(live.focusDip, focusDipGoal, dt, 0.22);
    live.contract = smoothApproach(live.contract, contractGoal, dt, stateName === 'win' ? 0.16 : 0.30);
    live.disperse = smoothApproach(live.disperse, disperseGoal, dt, 0.42);
    live.brightness = smoothApproach(live.brightness, brightnessGoal, dt, 0.24);
    live.swirlRate = smoothApproach(live.swirlRate, swirlRateGoal, dt, 0.24);
    live.flicker = smoothApproach(live.flicker, flickerGoal, dt, 0.12);

    // Integrate continuous rotation & noise phases (calm & slow under reduced-motion)
    const speedFactor = reduced ? 0.26 : 1.0;
    const rotSpeed = lerp(0.11, 0.82, live.energy) * speedFactor;
    const noiseSpeed = lerp(0.24, 1.55, live.energy) * speedFactor;

    rotY += dt * rotSpeed;
    swirlPhase += dt * live.swirlRate * speedFactor;
    noiseTime += dt * noiseSpeed;
    tiltPhase += dt * 0.28 * speedFactor;
    rotX = 0.16 + Math.sin(tiltPhase) * (reduced ? 0.03 : 0.14);

    let breathDelta = 0;
    if (!reduced && breathAmp > 0) {
      breathPhase += dt * breathFreq;
      breathDelta = Math.sin(breathPhase) * breathAmp;
    }

    const effFocus = clamp01(live.focus + live.focusDip);

    updateGlow(effFocus);
    updateWinRipple(reduced);

    if (mode === 'webgl') {
      renderWebGL(effFocus, breathDelta, reduced);
    } else if (mode === '2d') {
      renderCanvas2D(effFocus, breathDelta, reduced);
    }

    rafId = requestAnimationFrame(tick);
  }

  // ---- Public API ----
  function setState(name) {
    if (!STATES.includes(name)) return false;
    stateName = name;
    stateElapsed = 0;
    winRippleActive = name === 'win' && !prefersReducedMotion();

    if (name === 'idle') {
      target.focus = 0.46;
      target.energy = 0.16;
      target.speak = 0.0;
      target.strain = 0.0;
      target.contract = 0.0;
    } else if (name === 'thinking') {
      target.energy = 0.68;
      target.speak = 0.0;
      target.contract = 0.0;
    } else if (name === 'asking') {
      target.energy = 0.34;
      target.contract = 0.0;
    } else if (name === 'waiting') {
      target.energy = 0.19;
      target.speak = 0.0;
      target.contract = 0.0;
    } else if (name === 'guessing') {
      target.energy = 0.32;
      target.contract = 0.90;
    } else if (name === 'win') {
      target.focus = 0.86;
      target.energy = 0.14;
      target.speak = 0.0;
      target.strain = 0.0;
      target.contract = 0.0;
    } else if (name === 'lose') {
      target.focus = 0.06;
      target.energy = 0.10;
      target.speak = 0.0;
      target.contract = 0.0;
    } else if (name === 'inconsistent') {
      target.focus = 0.16;
      target.energy = 0.24;
      target.speak = 0.0;
      target.strain = Math.max(target.strain, 0.52);
      target.contract = 0.0;
    }

    return true;
  }

  function setFocus(val) {
    target.focus = clamp01(val);
    return target.focus;
  }

  function setEnergy(val) {
    target.energy = clamp01(val);
    return target.energy;
  }

  function setSpeak(val) {
    target.speak = clamp01(val);
    return target.speak;
  }

  function setStrain(val) {
    target.strain = clamp01(val);
    return target.strain;
  }

  function reset() {
    stateName = 'idle';
    stateElapsed = 0;
    winRippleActive = false;
    rippleCircle.style.opacity = '0';
    target.focus = 0.46;
    target.energy = 0.16;
    target.speak = 0.0;
    target.strain = 0.0;
    target.contract = 0.0;
  }

  function attachTo(slotEl) {
    if (!slotEl) {
      setVisible(false);
      return;
    }
    if (stageEl.parentNode !== slotEl) {
      slotEl.appendChild(stageEl);
    }
    mounted = true;
    setVisible(true);
    requestAnimationFrame(() => {
      resize();
    });
  }

  function setVisible(isVisible) {
    visible = Boolean(isVisible);
    updateRunningState();
  }

  function getState() {
    return stateName;
  }

  function getValues() {
    return {
      focus: target.focus,
      energy: target.energy,
      speak: target.speak,
      strain: target.strain,
      mode,
    };
  }

  function getAttemptRingGroup() {
    return attemptRingGroup;
  }

  function isRunning() {
    return rafId !== null;
  }

  // Handle WebGL context loss gracefully
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    stopLoop();
  });

  canvas.addEventListener('webglcontextrestored', () => {
    mode = 'none';
    gl = null;
    glProgram = null;
    ensureRenderer();
    resize();
    updateRunningState();
  });

  document.addEventListener('visibilitychange', () => {
    updateRunningState();
  });

  window.addEventListener('resize', () => {
    if (mounted && visible) {
      resize();
    }
  });

  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => {
      if (mounted && visible) {
        resize();
      }
    });
    ro.observe(stageEl);
  }

  window.Orb = {
    STATES,
    setState,
    setFocus,
    setEnergy,
    setSpeak,
    setStrain,
    reset,
    attachTo,
    setVisible,
    getState,
    getValues,
    getAttemptRingGroup,
    isRunning,
  };
})();
