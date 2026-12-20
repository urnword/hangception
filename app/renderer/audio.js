'use strict';

// Minimal offline Web Audio sound manager (DESIGN_V2.md section 10).
// - Starts AudioContext only after the first user click or key press.
// - Synthesizes quiet sine/triangle sounds with gentle envelopes by default.
// - Automatically overrides with local files in assets/sfx/<name>.(ogg|mp3|wav)
//   and assets/music/ambient.(ogg|mp3) if present (discovered via preload IPC).
// - Persists mute & volume in localStorage inside try/catch.
// - Pauses ambient when window is hidden or unfocused.
(function () {
  const STORAGE_MUTED_KEY = 'reader.audio.muted';
  const STORAGE_VOLUME_KEY = 'reader.audio.volume';

  const DEFAULT_VOLUME = 0.7;
  const AMBIENT_SYNTH_GAIN = 0.055;
  const AMBIENT_FILE_GAIN = 0.16;

  const AudioCtx = window.AudioContext || window.webkitAudioContext;

  let ctx = null;
  let masterGain = null;
  let ambientGain = null;
  let sfxGain = null;

  let unlocked = false;
  let muted = false;
  let volume = DEFAULT_VOLUME;
  let ambientEnabled = true;

  // Ambient node handles (either synth oscillators or looped override buffer)
  let ambientNodes = null;
  let ambientStopTimer = null;

  // Override URLs (from main process fs check) and decoded AudioBuffers
  let overrideUrls = { sfx: {}, ambient: null };
  let overridesFetched = false;
  const decodedSfx = Object.create(null);
  let decodedAmbient = null;
  let decodingStarted = false;

  const changeListeners = new Set();

  function clamp01(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return DEFAULT_VOLUME;
    return n < 0 ? 0 : n > 1 ? 1 : n;
  }

  function loadPersistedSettings() {
    try {
      const savedMuted = window.localStorage.getItem(STORAGE_MUTED_KEY);
      if (savedMuted === 'true') muted = true;
      else if (savedMuted === 'false') muted = false;
    } catch (_) {
      // ignore unavailable storage
    }

    try {
      const savedVol = window.localStorage.getItem(STORAGE_VOLUME_KEY);
      if (savedVol !== null && savedVol !== '') {
        volume = clamp01(parseFloat(savedVol));
      }
    } catch (_) {
      // ignore unavailable storage
    }
  }

  function savePersistedSettings() {
    try {
      window.localStorage.setItem(STORAGE_MUTED_KEY, muted ? 'true' : 'false');
      window.localStorage.setItem(STORAGE_VOLUME_KEY, volume.toFixed(2));
    } catch (_) {
      // ignore storage errors
    }
  }

  function notifyChange() {
    const snapshot = {
      muted,
      volume,
      unlocked,
      ambientRunning: Boolean(ambientNodes),
      ambientEnabled,
    };
    for (const cb of changeListeners) {
      try {
        cb(snapshot);
      } catch (_) {
        // keep notifying others
      }
    }
  }

  function isWindowActive() {
    return !document.hidden && (typeof document.hasFocus !== 'function' || document.hasFocus());
  }

  function applyMasterGain(immediate) {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const target = muted ? 0 : volume;
    masterGain.gain.cancelScheduledValues(now);
    if (immediate) {
      masterGain.gain.setValueAtTime(target, now);
    } else {
      masterGain.gain.setTargetAtTime(target, now, 0.04);
    }
  }

  async function fetchAndDecode(url) {
    if (!ctx || !url) return null;
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      return await ctx.decodeAudioData(arr);
    } catch (_) {
      return null;
    }
  }

  async function loadOverrideBuffers() {
    if (!ctx || decodingStarted) return;
    decodingStarted = true;

    if (!overridesFetched) {
      await fetchOverrideManifest();
    }

    const jobs = [];
    for (const [name, url] of Object.entries(overrideUrls.sfx || {})) {
      jobs.push(
        fetchAndDecode(url).then((buf) => {
          if (buf) decodedSfx[name] = buf;
        })
      );
    }

    if (overrideUrls.ambient) {
      jobs.push(
        fetchAndDecode(overrideUrls.ambient).then((buf) => {
          if (buf) {
            decodedAmbient = buf;
            // If ambient is already playing synth, smoothly switch to the override file
            if (ambientNodes && ambientNodes.kind === 'synth') {
              teardownAmbientNodes();
              syncAmbient();
            }
          }
        })
      );
    }

    await Promise.all(jobs);
  }

  async function fetchOverrideManifest() {
    overridesFetched = true;
    if (!window.orb || typeof window.orb.getAudioOverrides !== 'function') return;
    try {
      const discovered = await window.orb.getAudioOverrides();
      if (discovered && typeof discovered === 'object') {
        overrideUrls = {
          sfx: discovered.sfx && typeof discovered.sfx === 'object' ? discovered.sfx : {},
          ambient: typeof discovered.ambient === 'string' ? discovered.ambient : null,
        };
      }
    } catch (_) {
      // keep default empty override map
    }
  }

  function teardownAmbientNodes() {
    if (!ambientNodes) return;
    const nodes = ambientNodes;
    ambientNodes = null;
    for (const node of nodes.stoppables) {
      try {
        node.stop();
      } catch (_) {
        // already stopped
      }
    }
    for (const node of nodes.disconnectables) {
      try {
        node.disconnect();
      } catch (_) {
        // already disconnected
      }
    }
  }

  function startAmbientNodes() {
    if (!ctx || !ambientGain || ambientNodes) return;

    if (decodedAmbient) {
      const src = ctx.createBufferSource();
      src.buffer = decodedAmbient;
      src.loop = true;
      src.connect(ambientGain);
      src.start();
      ambientNodes = {
        kind: 'file',
        stoppables: [src],
        disconnectables: [src],
      };
      return;
    }

    // Very soft, slowly evolving low ambient bed (pure sine + subtle triangle)
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(235, now);
    filter.Q.setValueAtTime(0.65, now);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(65.41, now); // C2
    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.56, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(98.0, now); // G2
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.30, now);

    const osc3 = ctx.createOscillator();
    osc3.type = 'triangle';
    osc3.frequency.setValueAtTime(130.81, now); // C3
    osc3.detune.setValueAtTime(2.0, now);
    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.12, now);

    // Slow breath LFO modulating filter cutoff
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.065, now);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(52, now);

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);
    g1.connect(filter);
    g2.connect(filter);
    g3.connect(filter);
    filter.connect(ambientGain);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    lfo.start(now);

    ambientNodes = {
      kind: 'synth',
      stoppables: [osc1, osc2, osc3, lfo],
      disconnectables: [osc1, osc2, osc3, lfo, g1, g2, g3, lfoGain, filter],
    };
  }

  function syncAmbient() {
    if (!unlocked || !ctx || !ambientGain) return;

    const shouldPlay = ambientEnabled && !muted && isWindowActive();
    const now = ctx.currentTime;

    if (ambientStopTimer !== null) {
      clearTimeout(ambientStopTimer);
      ambientStopTimer = null;
    }

    if (shouldPlay) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (!ambientNodes) {
        ambientGain.gain.cancelScheduledValues(now);
        ambientGain.gain.setValueAtTime(0.0001, now);
        startAmbientNodes();
      }
      const targetLevel =
        ambientNodes && ambientNodes.kind === 'file' ? AMBIENT_FILE_GAIN : AMBIENT_SYNTH_GAIN;
      ambientGain.gain.cancelScheduledValues(now);
      ambientGain.gain.setTargetAtTime(targetLevel, now, 0.38);
      notifyChange();
    } else {
      ambientGain.gain.cancelScheduledValues(now);
      ambientGain.gain.setTargetAtTime(0.0001, now, 0.11);

      ambientStopTimer = setTimeout(() => {
        ambientStopTimer = null;
        if (!ambientEnabled || muted || !isWindowActive()) {
          teardownAmbientNodes();
          if (!isWindowActive() && ctx && ctx.state === 'running') {
            ctx.suspend().catch(() => {});
          }
          notifyChange();
        }
      }, 420);
    }
  }

  // ---- Gentle synthesized sound effects (sine & triangle, soft envelopes) ----
  function playSynthTick(variant) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const startHz = variant === 'yes' ? 500 : variant === 'no' ? 390 : 450;
    const endHz = variant === 'yes' ? 420 : variant === 'no' ? 310 : 355;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(endHz, now + 0.048);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.095, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.062);

    osc.connect(gain);
    gain.connect(sfxGain);

    osc.start(now);
    osc.stop(now + 0.075);
  }

  function playSynthGuess() {
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(760, now);
    filter.frequency.linearRampToValueAtTime(1150, now + 0.95);
    filter.connect(sfxGain);

    // Gentle rising sine + soft fifth triangle during guessing contraction (~1 s)
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(220, now);
    osc1.frequency.exponentialRampToValueAtTime(329.63, now + 0.96);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(0.068, now + 0.34);
    g1.gain.setValueAtTime(0.068, now + 0.94);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + 1.48);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(329.63, now);
    osc2.frequency.exponentialRampToValueAtTime(493.88, now + 0.96);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(0.024, now + 0.40);
    g2.gain.setValueAtTime(0.024, now + 0.94);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 1.48);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(filter);
    g2.connect(filter);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 1.54);
    osc2.stop(now + 1.54);
  }

  function playSynthWin() {
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.connect(sfxGain);

    // Soft open harmonic resolve: G3 + G4 -> C5 + E5
    const notes = [
      { type: 'triangle', freq: 196.0, delay: 0.0, peak: 0.032, dur: 1.15 },
      { type: 'sine', freq: 392.0, delay: 0.0, peak: 0.072, dur: 1.15 },
      { type: 'sine', freq: 523.25, delay: 0.13, peak: 0.068, dur: 1.35 },
      { type: 'sine', freq: 659.25, delay: 0.17, peak: 0.042, dur: 1.35 },
    ];

    for (const n of notes) {
      const start = now + n.delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(n.peak, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + n.dur);

      osc.connect(gain);
      gain.connect(filter);
      osc.start(start);
      osc.stop(start + n.dur + 0.05);
    }
  }

  function playSynthLose() {
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, now);
    filter.connect(sfxGain);

    // Soft falling two-voice glide: D4 -> A3, then A3 -> E3
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(293.66, now);
    osc1.frequency.exponentialRampToValueAtTime(220.0, now + 0.56);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(0.065, now + 0.035);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.96);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    const start2 = now + 0.18;
    osc2.frequency.setValueAtTime(220.0, start2);
    osc2.frequency.exponentialRampToValueAtTime(164.81, start2 + 0.72);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, start2);
    g2.gain.linearRampToValueAtTime(0.042, start2 + 0.045);
    g2.gain.exponentialRampToValueAtTime(0.0001, start2 + 1.12);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(filter);
    g2.connect(filter);

    osc1.start(now);
    osc1.stop(now + 1.02);
    osc2.start(start2);
    osc2.stop(start2 + 1.18);
  }

  function playBuffer(buffer) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(sfxGain);
    src.start();
  }

  // ---- Unlock on first user interaction ----
  function unlock() {
    if (unlocked || !AudioCtx) return unlocked;

    try {
      ctx = new AudioCtx();
    } catch (_) {
      return false;
    }

    masterGain = ctx.createGain();
    ambientGain = ctx.createGain();
    sfxGain = ctx.createGain();

    ambientGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    sfxGain.gain.setValueAtTime(1.0, ctx.currentTime);

    ambientGain.connect(masterGain);
    sfxGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    unlocked = true;
    applyMasterGain(true);

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    loadOverrideBuffers();
    syncAmbient();
    notifyChange();
    return true;
  }

  function onFirstGesture() {
    window.removeEventListener('pointerdown', onFirstGesture, true);
    window.removeEventListener('mousedown', onFirstGesture, true);
    window.removeEventListener('keydown', onFirstGesture, true);
    unlock();
  }

  // ---- Public API ----
  function play(name, variant) {
    if (!unlocked || !ctx || muted) return false;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (decodedSfx[name]) {
      playBuffer(decodedSfx[name]);
      return true;
    }

    if (name === 'tick') {
      playSynthTick(variant);
      return true;
    }
    if (name === 'guess') {
      playSynthGuess();
      return true;
    }
    if (name === 'win') {
      playSynthWin();
      return true;
    }
    if (name === 'lose') {
      playSynthLose();
      return true;
    }
    return false;
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    savePersistedSettings();
    applyMasterGain(false);
    syncAmbient();
    notifyChange();
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  function isMuted() {
    return muted;
  }

  function setVolume(nextVol) {
    volume = clamp01(nextVol);
    savePersistedSettings();
    applyMasterGain(false);
    notifyChange();
    return volume;
  }

  function getVolume() {
    return volume;
  }

  function setAmbientEnabled(enabled) {
    ambientEnabled = Boolean(enabled);
    syncAmbient();
    notifyChange();
    return ambientEnabled;
  }

  function toggleAmbient() {
    return setAmbientEnabled(!ambientEnabled);
  }

  function isAmbientRunning() {
    return Boolean(ambientNodes);
  }

  function isAmbientEnabled() {
    return ambientEnabled;
  }

  function isUnlocked() {
    return unlocked;
  }

  function getOverrides() {
    return {
      sfx: { ...overrideUrls.sfx },
      ambient: overrideUrls.ambient,
      loadedSfx: Object.keys(decodedSfx),
      loadedAmbient: Boolean(decodedAmbient),
    };
  }

  function onChange(cb) {
    if (typeof cb !== 'function') return () => {};
    changeListeners.add(cb);
    return () => changeListeners.delete(cb);
  }

  // Initialize settings & gesture/visibility listeners
  loadPersistedSettings();
  fetchOverrideManifest();

  window.addEventListener('pointerdown', onFirstGesture, true);
  window.addEventListener('mousedown', onFirstGesture, true);
  window.addEventListener('keydown', onFirstGesture, true);

  document.addEventListener('visibilitychange', syncAmbient);
  window.addEventListener('blur', syncAmbient);
  window.addEventListener('focus', syncAmbient);

  window.AudioEngine = {
    unlock,
    play,
    setMuted,
    toggleMute,
    isMuted,
    setVolume,
    getVolume,
    setAmbientEnabled,
    toggleAmbient,
    isAmbientRunning,
    isAmbientEnabled,
    isUnlocked,
    getOverrides,
    onChange,
  };
})();
