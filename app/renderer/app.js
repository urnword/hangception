'use strict';

// Screen state machine, thin attempt ring, orb focus/strain mapping, tiles & A-Z strip,
// status readout, and dev preview panel (DESIGN_V2 R1).
// No game logic lives here — all questions, guesses, patterns, hints, and attempt counts come from the C++ engine.
(function () {
  const LOW_ATTEMPTS_THRESHOLD = 3;
  const THINKING_PAUSE_MS = 620;
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  const SCREENS = {
    menu: document.getElementById('screen-menu'),
    categories: document.getElementById('screen-categories'),
    game: document.getElementById('screen-game'),
    result: document.getElementById('screen-result'),
    dictionary: document.getElementById('screen-dictionary'),
    rules: document.getElementById('screen-rules'),
    error: document.getElementById('screen-error'),
  };

  // Menu elements
  const btnPlay = document.getElementById('btn-play');
  const btnDictionary = document.getElementById('btn-dictionary');
  const btnRules = document.getElementById('btn-rules');
  const btnExit = document.getElementById('btn-exit');

  // Category screen elements
  const categoryListEl = document.getElementById('category-list');
  const btnCategoriesBack = document.getElementById('btn-categories-back');

  // Game screen elements
  const gameOrbSlotEl = SCREENS.game.querySelector('[data-orb-slot]');
  const questionAreaEl = document.getElementById('question-area');
  const questionTextEl = document.getElementById('question-text');
  const tileAreaEl = document.getElementById('tile-area');
  const lengthBadgeEl = document.getElementById('length-badge');
  const tileRowEl = document.getElementById('tile-row');
  const letterStripWrapEl = document.getElementById('letter-strip-wrap');
  const letterStripEl = document.getElementById('letter-strip');
  const letterStripSummaryEl = document.getElementById('letter-strip-summary');
  const gameNoticeEl = document.getElementById('game-notice');
  const btnYes = document.getElementById('btn-yes');
  const btnNo = document.getElementById('btn-no');
  const btnUndo = document.getElementById('btn-undo');
  const btnMenu = document.getElementById('btn-menu');
  const statusLineEl = document.getElementById('status-line');
  const statusReadoutEl = document.getElementById('status-readout');

  // Result screen elements
  const resultHeadingEl = document.getElementById('result-heading');
  const resultWordTilesEl = document.getElementById('result-word-tiles');
  const resultDetailEl = document.getElementById('result-detail');
  const resultSkipHintEl = document.getElementById('result-skip-hint');
  const resultActionsEl = document.getElementById('result-actions');
  const btnResultUndo = document.getElementById('btn-result-undo');
  const btnPlayAgain = document.getElementById('btn-play-again');
  const btnResultMenu = document.getElementById('btn-result-menu');

  // Dictionary & Rules screen buttons
  const btnDictionaryBack = document.getElementById('btn-dictionary-back');
  const btnRulesBack = document.getElementById('btn-rules-back');

  // Error screen elements
  const errorTitleEl = document.getElementById('error-title');
  const errorMessageEl = document.getElementById('error-message');
  const errorDetailEl = document.getElementById('error-detail');
  const btnRestart = document.getElementById('btn-restart');

  // Dev preview panel elements (disabled in packaged builds)
  const debugPanelEl = document.getElementById('debug-panel');
  const debugStatesEl = document.getElementById('debug-states');
  const debugCycleBtn = document.getElementById('debug-cycle');
  const debugResetBtn = document.getElementById('debug-reset');
  const debugCloseBtn = document.getElementById('debug-close');
  const debugTurnsEl = document.getElementById('debug-turns');
  const debugSliders = {
    focus: {
      input: document.getElementById('debug-focus'),
      val: document.getElementById('debug-focus-val'),
    },
    energy: {
      input: document.getElementById('debug-energy'),
      val: document.getElementById('debug-energy-val'),
    },
    speak: {
      input: document.getElementById('debug-speak'),
      val: document.getElementById('debug-speak-val'),
    },
    strain: {
      input: document.getElementById('debug-strain'),
      val: document.getElementById('debug-strain-val'),
    },
  };

  const orb = window.Orb;
  const ringGroup = orb.getAttemptRingGroup();

  let currentScreen = 'menu';
  let currentCategory = null;
  let waitingForEngine = false;
  let statusLineVisible = true;
  let devPanelAllowed = false;

  // Game focus / attempt ring tracking
  let gameStartCandidates = null;
  let ringSegmentCount = 0;
  let ringSegments = [];
  let activeTurnKind = 'question';

  // Tile flip tracking (slotKey -> { known: boolean, letter: string })
  let prevTileStates = new Map();
  let tileHistoryReady = false;

  // Persistent A-Z letter key elements
  const letterKeyMap = new Map();

  // Display-only timers
  let pauseNextTurn = false;
  let thinkingStartedAt = 0;
  let pendingRevealTimer = null;
  let typewriterTimer = null;
  let typewriterFullText = '';
  let previewSpeakTimer = null;

  // Result animation timers & state
  let resultAnimActive = false;
  let resultAnimKind = null; // 'won' | 'lost' | null
  let resultTimers = [];

  function prefersReducedMotion() {
    return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  }

  // ---- Focus & strain derivation (DESIGN_V2 section 5) ----
  function deriveFocus(candidatesLeft, startCandidates) {
    if (typeof candidatesLeft !== 'number') return 0.46;
    const start = Math.max(2, Number(startCandidates) || candidatesLeft || 2);
    const current = Math.max(1, candidatesLeft);
    const raw = 1 - Math.log(current) / Math.log(start);
    return Math.max(0, Math.min(1, raw));
  }

  function deriveStrain(attemptsLeft) {
    if (typeof attemptsLeft !== 'number' || attemptsLeft > LOW_ATTEMPTS_THRESHOLD) {
      return 0;
    }
    if (attemptsLeft <= 0) return 1.0;
    if (attemptsLeft === 3) return 0.35;
    if (attemptsLeft === 2) return 0.65;
    return 0.92;
  }

  // ---- Thin attempt ring around the orb (DESIGN_V2 section 6) ----
  function polarToCartesian(cx, cy, r, angleDeg) {
    const rad = (angleDeg * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  }

  function describeArc(cx, cy, r, startDeg, endDeg) {
    const start = polarToCartesian(cx, cy, r, startDeg);
    const end = polarToCartesian(cx, cy, r, endDeg);
    const largeArcFlag = endDeg - startDeg <= 180 ? '0' : '1';
    return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
  }

  function setRingVisible(visible) {
    ringGroup.classList.toggle('attempt-ring--hidden', !visible);
  }

  function setRingOpen(open) {
    ringGroup.classList.toggle('attempt-ring--open', Boolean(open));
  }

  function renderAttemptRing(attemptsLeft, maxAttempts) {
    const total = Math.max(0, Math.floor(Number(maxAttempts) || 0));
    const left = Math.max(0, Math.min(total, Math.floor(Number(attemptsLeft) || 0)));

    if (gameOrbSlotEl) {
      gameOrbSlotEl.setAttribute('aria-label', `${left} of ${total} attempts remaining`);
    }

    if (total === 0) {
      ringGroup.innerHTML = '';
      ringSegments = [];
      ringSegmentCount = 0;
      setRingVisible(false);
      return;
    }

    if (total !== ringSegmentCount || ringSegments.length !== total) {
      ringGroup.innerHTML = '';
      ringSegments = [];
      ringSegmentCount = total;

      const cx = 160;
      const cy = 160;
      const radius = 144;
      const sliceDeg = 360 / total;
      const gapDeg = Math.min(6.5, sliceDeg * 0.24);

      for (let i = 0; i < total; i++) {
        const startDeg = -90 + i * sliceDeg + gapDeg * 0.5;
        const endDeg = -90 + (i + 1) * sliceDeg - gapDeg * 0.5;
        const seg = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        seg.setAttribute('class', 'attempt-seg');
        seg.setAttribute('d', describeArc(cx, cy, radius, startDeg, endDeg));
        ringGroup.appendChild(seg);
        ringSegments.push(seg);
      }
    }

    const isWarn = left > 0 && left <= LOW_ATTEMPTS_THRESHOLD;
    for (let i = 0; i < total; i++) {
      const seg = ringSegments[i];
      const active = i < left;
      seg.classList.toggle('attempt-seg--active', active && !isWarn);
      seg.classList.toggle('attempt-seg--warn', active && isWarn);
      seg.classList.toggle('attempt-seg--used', !active);
    }

    setRingVisible(currentScreen === 'game' || currentScreen === 'result');
  }

  // ---- Status line readout (DESIGN_V2 section 7, toggled with I) ----
  function renderStatusLine(candidatesLeft, attemptsLeft, maxAttempts) {
    statusReadoutEl.innerHTML = '';
    const parts = [];

    if (typeof candidatesLeft === 'number') {
      const candSpan = document.createElement('span');
      candSpan.textContent = `candidates ${candidatesLeft}`;
      parts.push(candSpan);
    }

    if (typeof attemptsLeft === 'number' && typeof maxAttempts === 'number') {
      const attSpan = document.createElement('span');
      attSpan.textContent = `attempts ${attemptsLeft}/${maxAttempts}`;
      if (attemptsLeft <= LOW_ATTEMPTS_THRESHOLD) {
        attSpan.className = 'status-line__warn';
      }
      parts.push(attSpan);
    }

    parts.forEach((node, idx) => {
      if (idx > 0) {
        const sep = document.createElement('span');
        sep.textContent = '·';
        sep.setAttribute('aria-hidden', 'true');
        statusReadoutEl.appendChild(sep);
      }
      statusReadoutEl.appendChild(node);
    });
  }

  function applyStatusLineVisibility() {
    statusLineEl.classList.toggle('is-hidden', !statusLineVisible);
  }

  function toggleStatusLine() {
    statusLineVisible = !statusLineVisible;
    applyStatusLineVisibility();
  }

  // ---- Timers & cancellation ----
  function cancelPendingReveal() {
    if (pendingRevealTimer !== null) {
      clearTimeout(pendingRevealTimer);
      pendingRevealTimer = null;
    }
    pauseNextTurn = false;
  }

  function stopPreviewSpeak() {
    if (previewSpeakTimer !== null) {
      clearInterval(previewSpeakTimer);
      previewSpeakTimer = null;
    }
  }

  function finishTypewriter() {
    if (typewriterTimer !== null) {
      clearInterval(typewriterTimer);
      typewriterTimer = null;
    }
    orb.setSpeak(0);
    if (typewriterFullText !== '') {
      questionTextEl.classList.remove('question-text--thinking');
      questionTextEl.textContent = typewriterFullText;
    }
    if (currentScreen === 'game' && activeTurnKind !== 'guess' && orb.getState() === 'asking') {
      orb.setState('waiting');
      syncDebugUI();
    }
  }

  function cancelTypewriter() {
    if (typewriterTimer !== null) {
      clearInterval(typewriterTimer);
      typewriterTimer = null;
    }
    typewriterFullText = '';
    orb.setSpeak(0);
  }

  function clearResultTimers() {
    for (const id of resultTimers) {
      clearTimeout(id);
    }
    resultTimers = [];
    resultAnimActive = false;
    resultAnimKind = null;
  }

  function scheduleResultTimer(fn, delayMs) {
    const id = setTimeout(fn, delayMs);
    resultTimers.push(id);
    return id;
  }

  function resetTileHistory() {
    prevTileStates = new Map();
    tileHistoryReady = false;
  }

  // ---- Screen switching (pauses orb when off-screen) ----
  function showScreen(name) {
    if (currentScreen === 'result' && name !== 'result') {
      clearResultTimers();
      resultSkipHintEl.hidden = true;
      resultActionsEl.hidden = false;
    }

    currentScreen = name;
    for (const [key, el] of Object.entries(SCREENS)) {
      el.classList.toggle('active', key === name);
    }

    const activeScreenEl = SCREENS[name];
    const orbSlot = activeScreenEl ? activeScreenEl.querySelector('[data-orb-slot]') : null;

    if (orbSlot) {
      orb.attachTo(orbSlot);
    } else {
      orb.setVisible(false);
    }

    if (name === 'menu') {
      stopPreviewSpeak();
      setRingOpen(false);
      setRingVisible(false);
      orb.reset();
    } else if (name === 'game' || name === 'result') {
      setRingVisible(ringSegmentCount > 0);
    }

    syncDebugUI();
  }

  function setWaiting(waiting) {
    waitingForEngine = waiting;
    btnYes.disabled = waiting;
    btnNo.disabled = waiting;
    btnUndo.disabled = waiting;
    btnPlayAgain.disabled = waiting;
    btnResultUndo.disabled = waiting;
  }

  function sendCommand(cmd, options) {
    const opts = options || {};
    cancelPendingReveal();
    stopPreviewSpeak();
    setWaiting(true);

    if (opts.withThinking) {
      cancelTypewriter();
      pauseNextTurn = true;
      thinkingStartedAt = performance.now();
      setRingOpen(false);
      orb.setState('thinking');
      syncDebugUI();
      if (currentScreen === 'game') {
        questionTextEl.classList.add('question-text--thinking');
        questionTextEl.textContent = '...';
      }
    } else {
      pauseNextTurn = false;
    }

    window.orb.send(cmd);
  }

  function prepareFreshGameView() {
    clearResultTimers();
    stopPreviewSpeak();
    resetTileHistory();
    gameStartCandidates = null;
    ringSegmentCount = 0;
    ringSegments = [];
    ringGroup.innerHTML = '';
    setRingOpen(false);
    setRingVisible(false);

    gameNoticeEl.textContent = '';
    statusReadoutEl.textContent = '';
    tileAreaEl.hidden = true;
    tileRowEl.innerHTML = '';
    letterStripWrapEl.hidden = true;
    questionTextEl.classList.add('question-text--thinking');
    questionTextEl.textContent = '...';

    orb.setFocus(0.08);
    orb.setStrain(0);
    orb.setSpeak(0);
    orb.setState('thinking');
    showScreen('game');
  }

  // ---- Build persistent 26-key A-Z strip (display-only, logic unchanged) ----
  function buildLetterStrip() {
    letterStripEl.innerHTML = '';
    letterKeyMap.clear();
    for (const ch of ALPHABET) {
      const key = document.createElement('span');
      key.className = 'letter-key';
      key.textContent = ch;
      letterStripEl.appendChild(key);
      letterKeyMap.set(ch, key);
    }
  }

  function renderLetterStrip(hints) {
    if (!hints || typeof hints !== 'object') {
      letterStripWrapEl.hidden = true;
      letterStripSummaryEl.textContent = '';
      for (const el of letterKeyMap.values()) {
        el.classList.remove('letter-key--always', 'letter-key--never');
      }
      return;
    }

    const alwaysList = Array.isArray(hints.alwaysLetters)
      ? hints.alwaysLetters.map((s) => String(s).toUpperCase())
      : [];
    const neverList = Array.isArray(hints.neverLetters)
      ? hints.neverLetters.map((s) => String(s).toUpperCase())
      : [];

    const alwaysSet = new Set(alwaysList);
    const neverSet = new Set(neverList);

    for (const [ch, el] of letterKeyMap.entries()) {
      el.classList.toggle('letter-key--always', alwaysSet.has(ch));
      el.classList.toggle('letter-key--never', !alwaysSet.has(ch) && neverSet.has(ch));
    }

    const parts = [];
    if (alwaysList.length > 0) parts.push(`Known letters: ${alwaysList.join(', ')}.`);
    if (neverList.length > 0) parts.push(`Ruled out: ${neverList.join(', ')}.`);
    letterStripSummaryEl.textContent =
      parts.length > 0 ? parts.join(' ') : 'No letters confirmed or ruled out yet.';
    letterStripWrapEl.hidden = false;
  }

  // ---- Tile row with 3D flip animations (forward & Undo flip-back, logic unchanged) ----
  function createTileCard(spec, prevState, allowFlip) {
    const card = document.createElement('div');
    card.className = 'tile-card';
    card.dataset.tileKey = spec.key;

    const inner = document.createElement('div');
    inner.className = 'tile-inner';

    const unknownFace = document.createElement('div');
    unknownFace.className = 'tile-face tile-face--unknown';
    unknownFace.textContent = '_';

    const knownFace = document.createElement('div');
    knownFace.className = 'tile-face tile-face--known';
    knownFace.textContent = spec.known
      ? spec.letter
      : prevState && prevState.letter
      ? prevState.letter
      : '';

    inner.appendChild(unknownFace);
    inner.appendChild(knownFace);
    card.appendChild(inner);

    const reduced = prefersReducedMotion();
    const becameKnown =
      spec.known && allowFlip && (!prevState || !prevState.known || prevState.letter !== spec.letter);
    const becameUnknown = !spec.known && allowFlip && Boolean(prevState && prevState.known);

    if (becameKnown && !reduced) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          card.classList.add('is-known');
        });
      });
    } else if (becameUnknown && !reduced) {
      card.classList.add('no-anim', 'is-known');
      requestAnimationFrame(() => {
        card.classList.remove('no-anim');
        requestAnimationFrame(() => {
          card.classList.remove('is-known');
        });
      });
    } else {
      card.classList.add('no-anim');
      if (spec.known) card.classList.add('is-known');
    }

    return card;
  }

  function trimTrailingNulls(arr) {
    if (!Array.isArray(arr)) return [];
    let last = -1;
    for (let i = arr.length - 1; i >= 0; i--) {
      if (arr[i] !== null && arr[i] !== undefined && arr[i] !== '') {
        last = i;
        break;
      }
    }
    return last >= 0 ? arr.slice(0, last + 1) : [];
  }

  function trimLeadingNulls(arr) {
    if (!Array.isArray(arr)) return [];
    let first = -1;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] !== null && arr[i] !== undefined && arr[i] !== '') {
        first = i;
        break;
      }
    }
    return first >= 0 ? arr.slice(first) : [];
  }

  function renderTileRow(pattern, hints) {
    tileRowEl.innerHTML = '';

    const hasPattern = typeof pattern === 'string' && pattern.trim() !== '';
    const hasHints = Boolean(hints && typeof hints === 'object');

    if (!hasPattern && !hasHints) {
      lengthBadgeEl.hidden = true;
      tileAreaEl.hidden = true;
      resetTileHistory();
      return;
    }

    const nextStates = new Map();
    const allowFlip = tileHistoryReady;

    function appendTile(key, letterOrNull) {
      const known =
        letterOrNull !== null &&
        letterOrNull !== undefined &&
        letterOrNull !== '' &&
        letterOrNull !== '_';
      const letter = known ? String(letterOrNull).toUpperCase() : '';
      const spec = { key, known, letter };
      const prev = prevTileStates.get(key) || null;
      tileRowEl.appendChild(createTileCard(spec, prev, allowFlip));
      nextStates.set(key, { known, letter });
    }

    function appendEllipsis() {
      const dots = document.createElement('span');
      dots.className = 'tile-ellipsis';
      dots.textContent = '...';
      dots.setAttribute('aria-hidden', 'true');
      tileRowEl.appendChild(dots);
    }

    if (hasPattern) {
      lengthBadgeEl.hidden = true;
      const tokens = pattern.trim().split(/\s+/);
      for (let i = 0; i < tokens.length; i++) {
        appendTile(`pat:${i}`, tokens[i]);
      }
    } else {
      const minLen = Number(hints.minLength) || 0;
      const maxLen = Number(hints.maxLength) || 0;

      if (minLen > 0 && maxLen > 0) {
        lengthBadgeEl.textContent =
          minLen === maxLen
            ? `${minLen} ${minLen === 1 ? 'letter' : 'letters'}`
            : `${minLen}-${maxLen} letters`;
        lengthBadgeEl.hidden = false;
      } else {
        lengthBadgeEl.hidden = true;
      }

      const startSlice = trimTrailingNulls(hints.fromStart);
      const endSlice = trimLeadingNulls(hints.fromEnd);
      const nothingKnown = startSlice.length === 0 && endSlice.length === 0;

      if (nothingKnown) {
        const placeholderCount = minLen === maxLen && minLen > 0 ? minLen : 3;
        for (let i = 0; i < placeholderCount; i++) {
          appendTile(`ph:${i}`, null);
        }
      } else if (minLen === maxLen && minLen > 0) {
        const fromStart = Array.isArray(hints.fromStart) ? hints.fromStart : [];
        const fromEnd = Array.isArray(hints.fromEnd) ? hints.fromEnd : [];
        for (let i = 0; i < minLen; i++) {
          const val = fromStart[i] != null ? fromStart[i] : fromEnd[i];
          appendTile(`pat:${i}`, val != null ? val : null);
        }
      } else {
        for (let i = 0; i < startSlice.length; i++) {
          appendTile(`start:${i}`, startSlice[i]);
        }
        appendEllipsis();
        for (let i = 0; i < endSlice.length; i++) {
          const offsetFromEnd = endSlice.length - 1 - i;
          appendTile(`end:${offsetFromEnd}`, endSlice[i]);
        }
      }
    }

    prevTileStates = nextStates;
    tileHistoryReady = true;
    tileAreaEl.hidden = false;
  }

  function renderCategories(items) {
    categoryListEl.innerHTML = '';
    if (!Array.isArray(items) || items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'panel-body';
      empty.textContent = 'No categories were returned by the engine.';
      categoryListEl.appendChild(empty);
      return;
    }

    for (const item of items) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'category-card';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'category-card__name';
      nameSpan.textContent = item.name;

      const countSpan = document.createElement('span');
      countSpan.className = 'category-card__count';
      countSpan.textContent = `${item.wordCount} words`;

      card.appendChild(nameSpan);
      card.appendChild(countSpan);

      card.addEventListener('click', () => {
        if (waitingForEngine) return;
        currentCategory = item.name;
        prepareFreshGameView();
        sendCommand({ cmd: 'start', category: item.name }, { withThinking: true });
      });

      categoryListEl.appendChild(card);
    }
  }

  // ---- Typewriter with gentle simulated speak envelope ----
  function startTypewriter(text, turnKind) {
    cancelTypewriter();
    stopPreviewSpeak();
    const full = String(text || '');
    typewriterFullText = full;
    questionTextEl.classList.remove('question-text--thinking');
    questionTextEl.setAttribute('aria-label', full);

    if (!full || prefersReducedMotion()) {
      questionTextEl.textContent = full;
      orb.setSpeak(0);
      if (turnKind !== 'guess') {
        orb.setState('waiting');
      }
      syncDebugUI();
      return;
    }

    const revealedSpan = document.createElement('span');
    revealedSpan.className = 'tw-revealed';
    const pendingSpan = document.createElement('span');
    pendingSpan.className = 'tw-pending';
    pendingSpan.setAttribute('aria-hidden', 'true');

    let index = 0;
    revealedSpan.textContent = '';
    pendingSpan.textContent = full;

    questionTextEl.textContent = '';
    questionTextEl.appendChild(revealedSpan);
    questionTextEl.appendChild(pendingSpan);

    const startMs = performance.now();
    const stepMs = Math.min(26, Math.max(12, Math.floor(720 / full.length)));

    typewriterTimer = setInterval(() => {
      index += 1;
      if (index >= full.length) {
        finishTypewriter();
        return;
      }

      revealedSpan.textContent = full.slice(0, index);
      pendingSpan.textContent = full.slice(index);

      // Gentle simulated voice envelope while text types out
      const ch = full[index - 1] || ' ';
      const isPauseChar = /[\s,.;:?!]/.test(ch);
      const t = (performance.now() - startMs) / 1000;
      const wave = 0.40 + 0.22 * Math.sin(t * 13.0) + 0.14 * Math.sin(t * 21.5 + 0.8);
      orb.setSpeak(isPauseChar ? wave * 0.2 : Math.max(0.12, Math.min(0.78, wave)));
    }, stepMs);
  }

  function revealTurn(msg) {
    pendingRevealTimer = null;
    pauseNextTurn = false;
    setWaiting(false);
    stopPreviewSpeak();

    activeTurnKind = msg.kind === 'guess' ? 'guess' : 'question';
    gameNoticeEl.textContent = '';

    if (gameStartCandidates === null && typeof msg.candidatesLeft === 'number') {
      gameStartCandidates = msg.candidatesLeft;
    }

    const focus = deriveFocus(msg.candidatesLeft, gameStartCandidates);
    const strain = deriveStrain(msg.attemptsLeft);

    setRingOpen(false);
    renderAttemptRing(msg.attemptsLeft, msg.maxAttempts);
    renderStatusLine(msg.candidatesLeft, msg.attemptsLeft, msg.maxAttempts);

    orb.setFocus(focus);
    orb.setStrain(strain);
    orb.setState(activeTurnKind === 'guess' ? 'guessing' : 'asking');

    renderTileRow(msg.pattern, msg.hints);
    renderLetterStrip(msg.hints);
    showScreen('game');
    startTypewriter(msg.text || '', activeTurnKind);
    syncDebugUI();
  }

  function handleTurnMessage(msg) {
    if (pauseNextTurn) {
      const elapsed = performance.now() - thinkingStartedAt;
      const targetPause = prefersReducedMotion() ? 500 : THINKING_PAUSE_MS;
      const remaining = Math.max(0, targetPause - elapsed);
      pendingRevealTimer = setTimeout(() => {
        revealTurn(msg);
      }, remaining);
    } else {
      revealTurn(msg);
    }
  }

  // ---- Result screen & orb end behaviours ----
  function completeResultAnimation() {
    if (!resultAnimActive) return;

    if (resultAnimKind === 'won') {
      for (const card of resultWordTilesEl.querySelectorAll('.tile-card')) {
        card.classList.add('is-known');
      }
    }

    clearResultTimers();
    resultSkipHintEl.hidden = true;
    resultActionsEl.hidden = false;
    syncDebugUI();
  }

  function startWinAnimation(word) {
    const cleanWord = String(word || '').trim().toUpperCase();
    resultWordTilesEl.innerHTML = '';

    setRingOpen(false);
    orb.setState('win');

    const cards = [];
    if (cleanWord) {
      resultWordTilesEl.setAttribute('aria-label', `Secret word: ${cleanWord}`);
      for (let i = 0; i < cleanWord.length; i++) {
        const card = createTileCard(
          { key: `win:${i}`, known: false, letter: cleanWord[i] },
          null,
          false
        );
        const knownFace = card.querySelector('.tile-face--known');
        if (knownFace) knownFace.textContent = cleanWord[i];
        card.classList.remove('no-anim');
        resultWordTilesEl.appendChild(card);
        cards.push(card);
      }
      resultWordTilesEl.hidden = false;
    } else {
      resultWordTilesEl.hidden = true;
    }

    resultAnimActive = true;
    resultAnimKind = 'won';
    resultActionsEl.hidden = true;
    resultSkipHintEl.hidden = false;

    if (prefersReducedMotion()) {
      for (const card of cards) card.classList.add('is-known');
      scheduleResultTimer(completeResultAnimation, 420);
      return;
    }

    const staggerMs = 95;
    const baseDelay = 480;
    cards.forEach((card, idx) => {
      scheduleResultTimer(() => {
        card.classList.add('is-known');
      }, baseDelay + idx * staggerMs);
    });

    const totalMs = Math.max(1650, baseDelay + cards.length * staggerMs + 420);
    scheduleResultTimer(completeResultAnimation, totalMs);
  }

  function startLoseAnimation() {
    resultWordTilesEl.innerHTML = '';
    resultWordTilesEl.hidden = true;

    setRingOpen(true);
    orb.setStrain(1);
    orb.setState('lose');

    resultAnimActive = true;
    resultAnimKind = 'lost';
    resultActionsEl.hidden = true;
    resultSkipHintEl.hidden = false;

    const totalMs = prefersReducedMotion() ? 450 : 1350;
    scheduleResultTimer(completeResultAnimation, totalMs);
  }

  function renderResult(msg) {
    cancelPendingReveal();
    cancelTypewriter();
    clearResultTimers();
    stopPreviewSpeak();
    setWaiting(false);

    resultWordTilesEl.hidden = true;
    resultWordTilesEl.innerHTML = '';
    resultSkipHintEl.hidden = true;
    resultActionsEl.hidden = false;
    btnResultUndo.hidden = true;
    btnPlayAgain.hidden = !currentCategory;

    if (msg.result === 'won') {
      resultHeadingEl.textContent = 'Word found';
      resultDetailEl.textContent = `${msg.attemptsUsed} of ${msg.maxAttempts} attempts`;
      showScreen('result');
      startWinAnimation(msg.word);
    } else if (msg.result === 'lost') {
      if (typeof msg.maxAttempts === 'number') {
        renderAttemptRing(0, msg.maxAttempts);
      }
      resultHeadingEl.textContent = 'Out of attempts';
      resultDetailEl.textContent = `${msg.attemptsUsed} of ${msg.maxAttempts} attempts used`;
      showScreen('result');
      startLoseAnimation();
    } else if (msg.result === 'no_word_fits') {
      setRingOpen(false);
      orb.setState('inconsistent');
      resultHeadingEl.textContent = 'No matching word';
      resultDetailEl.textContent =
        'No word in this list matches all of your answers.';
      btnResultUndo.hidden = false;
      showScreen('result');
    } else {
      resultHeadingEl.textContent = 'Game over';
      resultDetailEl.textContent = '';
      showScreen('result');
    }

    syncDebugUI();
  }

  function showEngineError(info) {
    cancelPendingReveal();
    cancelTypewriter();
    clearResultTimers();
    stopPreviewSpeak();
    setWaiting(false);
    errorTitleEl.textContent = (info && info.title) || 'Engine Error';
    errorMessageEl.textContent =
      (info && info.message) || 'The game engine encountered an unexpected error.';

    const detail = info && info.detail ? String(info.detail).trim() : '';
    if (detail) {
      errorDetailEl.textContent = detail;
      errorDetailEl.hidden = false;
    } else {
      errorDetailEl.textContent = '';
      errorDetailEl.hidden = true;
    }

    showScreen('error');
  }

  // Handle engine JSON protocol messages
  window.orb.onMessage((msg) => {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'categories') {
      setWaiting(false);
      renderCategories(msg.items);
      showScreen('categories');
    } else if (msg.type === 'turn') {
      handleTurnMessage(msg);
    } else if (msg.type === 'end') {
      renderResult(msg);
    } else if (msg.type === 'error') {
      cancelPendingReveal();
      setWaiting(false);
      if (currentScreen === 'game') {
        gameNoticeEl.textContent = msg.message || 'Engine error.';
      } else {
        showEngineError({
          title: 'Engine Error',
          message: msg.message || 'The engine reported an error.',
          detail: '',
        });
      }
    }
  });

  window.orb.onEngineError((info) => {
    showEngineError(info);
  });

  window.orb.onEngineReady(() => {
    cancelPendingReveal();
    clearResultTimers();
    setWaiting(false);
    if (currentScreen === 'error') {
      showScreen('menu');
    }
  });

  // Clicking question area finishes typewriter
  questionAreaEl.addEventListener('click', finishTypewriter);

  // Clicking anywhere on Result screen during animation skips ahead
  SCREENS.result.addEventListener('click', () => {
    if (resultAnimActive) {
      completeResultAnimation();
    }
  });

  // Menu actions
  btnPlay.addEventListener('click', () => {
    categoryListEl.innerHTML = '<p class="panel-body">Loading categories...</p>';
    showScreen('categories');
    sendCommand({ cmd: 'list_categories' });
  });

  btnDictionary.addEventListener('click', () => showScreen('dictionary'));
  btnRules.addEventListener('click', () => showScreen('rules'));
  btnExit.addEventListener('click', () => window.orb.exitApp());

  // Navigation buttons
  btnCategoriesBack.addEventListener('click', () => {
    cancelPendingReveal();
    setWaiting(false);
    showScreen('menu');
  });
  btnDictionaryBack.addEventListener('click', () => showScreen('menu'));
  btnRulesBack.addEventListener('click', () => showScreen('menu'));

  // Game actions
  function answerYes() {
    if (currentScreen !== 'game' || waitingForEngine) return;
    gameNoticeEl.textContent = '';
    sendCommand({ cmd: 'answer', value: true }, { withThinking: true });
  }

  function answerNo() {
    if (currentScreen !== 'game' || waitingForEngine) return;
    gameNoticeEl.textContent = '';
    sendCommand({ cmd: 'answer', value: false }, { withThinking: true });
  }

  function doUndo() {
    if (currentScreen !== 'game' || waitingForEngine) return;
    gameNoticeEl.textContent = '';
    sendCommand({ cmd: 'undo' });
  }

  function backToMenu() {
    cancelPendingReveal();
    cancelTypewriter();
    clearResultTimers();
    stopPreviewSpeak();
    resetTileHistory();
    setWaiting(false);
    gameStartCandidates = null;
    ringSegmentCount = 0;
    ringSegments = [];
    ringGroup.innerHTML = '';
    gameNoticeEl.textContent = '';
    showScreen('menu');
  }

  btnYes.addEventListener('click', answerYes);
  btnNo.addEventListener('click', answerNo);
  btnUndo.addEventListener('click', doUndo);
  btnMenu.addEventListener('click', backToMenu);

  // Result actions
  btnResultUndo.addEventListener('click', () => {
    if (waitingForEngine) return;
    sendCommand({ cmd: 'undo' });
  });

  btnPlayAgain.addEventListener('click', () => {
    if (!currentCategory || waitingForEngine) return;
    prepareFreshGameView();
    sendCommand({ cmd: 'start', category: currentCategory }, { withThinking: true });
  });

  btnResultMenu.addEventListener('click', backToMenu);

  // Error screen action
  btnRestart.addEventListener('click', () => {
    window.orb.restart();
  });

  // ---- Dev preview panel (F2 or Ctrl+Shift+D; dev builds only) ----
  const FAKE_TURNS = [
    {
      label: 'Mixed (none)',
      payload: {
        type: 'turn',
        kind: 'question',
        text: 'Does your word start with a vowel?',
        attemptsLeft: 8,
        maxAttempts: 9,
        candidatesLeft: 28,
        pattern: null,
        hints: {
          minLength: 4,
          maxLength: 8,
          fromStart: [null, null, null, null],
          fromEnd: [null, null, null, null],
          alwaysLetters: [],
          neverLetters: ['Q', 'X', 'Z'],
        },
      },
    },
    {
      label: 'Mixed hints',
      payload: {
        type: 'turn',
        kind: 'question',
        text: 'Does your word contain double letters?',
        attemptsLeft: 6,
        maxAttempts: 9,
        candidatesLeft: 6,
        pattern: null,
        hints: {
          minLength: 6,
          maxLength: 9,
          fromStart: ['B', 'A', 'N', null, null, null],
          fromEnd: [null, null, null, 'A', 'N', 'A'],
          alwaysLetters: ['A', 'B', 'N'],
          neverLetters: ['C', 'F', 'H', 'J', 'K', 'M', 'Q', 'V', 'W', 'X', 'Z'],
        },
      },
    },
    {
      label: 'Uniform pattern',
      payload: {
        type: 'turn',
        kind: 'guess',
        text: 'Is your word BANANA?',
        guess: 'banana',
        attemptsLeft: 3,
        maxAttempts: 9,
        candidatesLeft: 2,
        pattern: 'B _ N _ N _',
        hints: {
          minLength: 6,
          maxLength: 6,
          fromStart: ['B', null, 'N', null, 'N', null],
          fromEnd: ['B', null, 'N', null, 'N', null],
          alwaysLetters: ['B', 'N'],
          neverLetters: [
            'C', 'D', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'O', 'P',
            'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
          ],
        },
      },
    },
    {
      label: 'Hints null',
      payload: {
        type: 'turn',
        kind: 'question',
        text: 'Does your word have 7 or more letters?',
        attemptsLeft: 9,
        maxAttempts: 9,
        candidatesLeft: 65,
        pattern: null,
        hints: null,
      },
    },
  ];

  function syncDebugUI() {
    if (!devPanelAllowed || !debugPanelEl || debugPanelEl.hidden) return;
    const activeState = orb.getState();
    for (const btn of debugStatesEl.querySelectorAll('button')) {
      btn.classList.toggle('is-active', btn.dataset.state === activeState);
    }

    const vals = orb.getValues();
    for (const key of ['focus', 'energy', 'speak', 'strain']) {
      const ctrl = debugSliders[key];
      if (!ctrl || !ctrl.input || !ctrl.val) continue;
      if (document.activeElement !== ctrl.input) {
        ctrl.input.value = vals[key].toFixed(2);
      }
      ctrl.val.textContent = vals[key].toFixed(2);
    }
  }

  function startPreviewSpeakEnvelope() {
    stopPreviewSpeak();
    if (prefersReducedMotion()) return;
    const startMs = performance.now();
    previewSpeakTimer = setInterval(() => {
      const elapsed = (performance.now() - startMs) / 1000;
      if (elapsed >= 1.8 || orb.getState() !== 'asking') {
        stopPreviewSpeak();
        orb.setSpeak(0);
        syncDebugUI();
        return;
      }
      const env = Math.sin((elapsed / 1.8) * Math.PI);
      const wave = (0.36 + 0.34 * Math.sin(elapsed * 13.0) + 0.16 * Math.sin(elapsed * 21.0)) * env;
      orb.setSpeak(Math.max(0, Math.min(0.85, wave)));
      syncDebugUI();
    }, 30);
  }

  function applyDebugState(name) {
    stopPreviewSpeak();
    setRingOpen(name === 'lose');
    orb.setState(name);
    if (name === 'asking') {
      startPreviewSpeakEnvelope();
    }
    syncDebugUI();
  }

  function buildDebugPanel() {
    for (const name of orb.STATES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'debug-btn';
      btn.dataset.state = name;
      btn.textContent = name;
      btn.addEventListener('click', () => applyDebugState(name));
      debugStatesEl.appendChild(btn);
    }

    const setters = {
      focus: (v) => orb.setFocus(v),
      energy: (v) => orb.setEnergy(v),
      speak: (v) => {
        stopPreviewSpeak();
        orb.setSpeak(v);
      },
      strain: (v) => orb.setStrain(v),
    };

    for (const key of ['focus', 'energy', 'speak', 'strain']) {
      const ctrl = debugSliders[key];
      ctrl.input.addEventListener('input', () => {
        const num = Number(ctrl.input.value);
        setters[key](num);
        ctrl.val.textContent = num.toFixed(2);
      });
    }

    debugCycleBtn.addEventListener('click', () => {
      const idx = orb.STATES.indexOf(orb.getState());
      const next = orb.STATES[(idx + 1) % orb.STATES.length];
      applyDebugState(next);
    });

    debugResetBtn.addEventListener('click', () => {
      stopPreviewSpeak();
      clearResultTimers();
      setRingOpen(false);
      orb.reset();
      resultSkipHintEl.hidden = true;
      resultActionsEl.hidden = false;
      syncDebugUI();
    });

    for (const sample of FAKE_TURNS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'debug-btn';
      btn.textContent = sample.label;
      btn.addEventListener('click', () => {
        cancelPendingReveal();
        clearResultTimers();
        stopPreviewSpeak();
        if (!currentCategory) currentCategory = 'Preview';
        if (gameStartCandidates === null) gameStartCandidates = 65;
        revealTurn(sample.payload);
      });
      debugTurnsEl.appendChild(btn);
    }

    debugCloseBtn.addEventListener('click', () => {
      debugPanelEl.hidden = true;
    });
  }

  function toggleDebugPanel() {
    if (!devPanelAllowed || !debugPanelEl) return;
    debugPanelEl.hidden = !debugPanelEl.hidden;
    if (!debugPanelEl.hidden) syncDebugUI();
  }

  buildLetterStrip();
  buildDebugPanel();
  applyStatusLineVisibility();

  // Keyboard shortcuts
  document.addEventListener('keydown', (event) => {
    if (
      devPanelAllowed &&
      (event.key === 'F2' ||
        (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'd'))
    ) {
      event.preventDefault();
      toggleDebugPanel();
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (currentScreen === 'result' && resultAnimActive && event.key === 'Enter') {
      event.preventDefault();
      completeResultAnimation();
      return;
    }

    if (currentScreen === 'game') {
      const key = event.key.toLowerCase();
      if (key === 'y') {
        event.preventDefault();
        answerYes();
      } else if (key === 'n') {
        event.preventDefault();
        answerNo();
      } else if (key === 'u') {
        event.preventDefault();
        doUndo();
      } else if (key === 'i') {
        event.preventDefault();
        toggleStatusLine();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        backToMenu();
      }
    } else if (
      event.key === 'Escape' &&
      (currentScreen === 'categories' || currentScreen === 'dictionary' || currentScreen === 'rules')
    ) {
      event.preventDefault();
      backToMenu();
    }
  });

  // Initial mount on Menu screen
  showScreen('menu');

  // Check whether packaged (F2 dev panel is only enabled when not packaged)
  if (typeof window.orb.isPackaged === 'function') {
    window.orb.isPackaged().then((packaged) => {
      devPanelAllowed = !packaged;
      if (packaged && debugPanelEl) {
        debugPanelEl.remove();
      }
    });
  }

  window.orb.checkEngine().then((status) => {
    if (status && status.status === 'error') {
      showEngineError(status.error);
    }
  });
})();
