'use strict';

// Screen state machine + Phase 2 expressions/stars/cracks + Phase 3 tiles, A-Z strip & win/lose animations.
// No game logic lives here — all questions, guesses, patterns, hints, and attempt counts come from the C++ engine.
(function () {
  const CONFIDENT_CANDIDATES_THRESHOLD = 10;
  const NERVOUS_ATTEMPTS_THRESHOLD = 3;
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
  const gameCategoryEl = document.getElementById('game-category');
  const gameCandidatesEl = document.getElementById('game-candidates');
  const attemptStarsEl = document.getElementById('attempt-stars');
  const questionPanelEl = document.getElementById('question-panel');
  const turnBadgeEl = document.getElementById('turn-badge');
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

  // Result screen elements
  const resultHeadingEl = document.getElementById('result-heading');
  const resultWordTilesEl = document.getElementById('result-word-tiles');
  const resultDetailEl = document.getElementById('result-detail');
  const resultSkipHintEl = document.getElementById('result-skip-hint');
  const resultActionsEl = document.getElementById('result-actions');
  const btnResultUndo = document.getElementById('btn-result-undo');
  const btnPlayAgain = document.getElementById('btn-play-again');
  const btnResultMenu = document.getElementById('btn-result-menu');

  // Placeholder screen buttons
  const btnDictionaryBack = document.getElementById('btn-dictionary-back');
  const btnRulesBack = document.getElementById('btn-rules-back');

  // Error screen elements
  const errorTitleEl = document.getElementById('error-title');
  const errorMessageEl = document.getElementById('error-message');
  const errorDetailEl = document.getElementById('error-detail');
  const btnRestart = document.getElementById('btn-restart');

  // Hidden dev preview panel elements
  const debugPanelEl = document.getElementById('debug-panel');
  const debugExpressionsEl = document.getElementById('debug-expressions');
  const debugCracksEl = document.getElementById('debug-cracks');
  const debugCycleBtn = document.getElementById('debug-cycle');
  const debugCloseBtn = document.getElementById('debug-close');
  const debugPlayWinBtn = document.getElementById('debug-play-win');
  const debugPlayLoseBtn = document.getElementById('debug-play-lose');
  const debugResetBallBtn = document.getElementById('debug-reset-ball');
  const debugTurnsEl = document.getElementById('debug-turns');

  const ball = window.MadameBall;
  const particles = window.OrbParticles;
  ball.mountAll();
  particles.init(document.getElementById('fx-canvas'));

  let currentScreen = 'menu';
  let currentCategory = null;
  let waitingForEngine = false;

  // Star tracking
  let starMaxCount = 0;
  let lastAttemptsLeft = null;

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

  // Result animation timers & state
  let resultAnimActive = false;
  let resultAnimKind = null; // 'won' | 'lost' | null
  let resultTimers = [];

  function prefersReducedMotion() {
    return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  }

  function cancelPendingReveal() {
    if (pendingRevealTimer !== null) {
      clearTimeout(pendingRevealTimer);
      pendingRevealTimer = null;
    }
    pauseNextTurn = false;
  }

  function finishTypewriter() {
    if (typewriterTimer !== null) {
      clearInterval(typewriterTimer);
      typewriterTimer = null;
    }
    if (typewriterFullText !== '') {
      questionTextEl.classList.remove('question-text--thinking');
      questionTextEl.textContent = typewriterFullText;
    }
  }

  function cancelTypewriter() {
    if (typewriterTimer !== null) {
      clearInterval(typewriterTimer);
      typewriterTimer = null;
    }
    typewriterFullText = '';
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

  function setBallState(expression, cracks) {
    if (expression) ball.setExpression(expression);
    if (typeof cracks === 'number') ball.setCracks(cracks);
    syncDebugHighlight();
  }

  function restoreIntactBall(expression, cracks) {
    ball.clearGoldBurst();
    ball.setShudder(false);
    ball.setShattered(false);
    setBallState(expression || 'curious', typeof cracks === 'number' ? cracks : 0);
  }

  function expressionForTurn(msg) {
    if (msg.kind === 'guess') return 'guessing';
    if (typeof msg.attemptsLeft === 'number' && msg.attemptsLeft <= NERVOUS_ATTEMPTS_THRESHOLD) {
      return 'nervous';
    }
    if (
      typeof msg.candidatesLeft === 'number' &&
      msg.candidatesLeft <= CONFIDENT_CANDIDATES_THRESHOLD
    ) {
      return 'confident';
    }
    return 'curious';
  }

  function cracksForAttemptsLeft(attemptsLeft) {
    if (typeof attemptsLeft !== 'number' || attemptsLeft > NERVOUS_ATTEMPTS_THRESHOLD) {
      return 0;
    }
    return Math.max(0, Math.min(3, NERVOUS_ATTEMPTS_THRESHOLD - attemptsLeft + 1));
  }

  function showScreen(name) {
    if (currentScreen === 'result' && name !== 'result') {
      clearResultTimers();
      particles.stop();
      resultSkipHintEl.hidden = true;
      resultActionsEl.hidden = false;
    }

    currentScreen = name;
    for (const [key, el] of Object.entries(SCREENS)) {
      el.classList.toggle('active', key === name);
    }

    if (name === 'menu') {
      particles.stop();
      restoreIntactBall('curious', 0);
    }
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
    setWaiting(true);

    if (opts.withThinking) {
      cancelTypewriter();
      pauseNextTurn = true;
      thinkingStartedAt = performance.now();
      ball.clearGoldBurst();
      ball.setShudder(false);
      ball.setShattered(false);
      setBallState('thinking');
      if (currentScreen === 'game') {
        turnBadgeEl.hidden = true;
        questionTextEl.classList.add('question-text--thinking');
        questionTextEl.textContent = 'Peering into the mist...';
      }
    } else {
      pauseNextTurn = false;
    }

    window.orb.send(cmd);
  }

  function prepareFreshGameView() {
    clearResultTimers();
    particles.stop();
    resetTileHistory();
    lastAttemptsLeft = null;
    starMaxCount = 0;
    gameNoticeEl.textContent = '';
    gameCategoryEl.textContent = currentCategory || '';
    gameCandidatesEl.textContent = '';
    tileAreaEl.hidden = true;
    tileRowEl.innerHTML = '';
    letterStripWrapEl.hidden = true;
    attemptStarsEl.innerHTML = '';
    restoreIntactBall('thinking', 0);
    turnBadgeEl.hidden = true;
    questionTextEl.classList.add('question-text--thinking');
    questionTextEl.textContent = 'Peering into the mist...';
    showScreen('game');
  }

  // ---- Build persistent 26-key A-Z strip (display-only) ----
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
    letterStripSummaryEl.textContent = parts.length > 0 ? parts.join(' ') : 'No letters confirmed or ruled out yet.';
    letterStripWrapEl.hidden = false;
  }

  // ---- Tile row with 3D flip animations (forward & Undo flip-back) ----
  function createTileCard(spec, prevState, allowFlip) {
    const card = document.createElement('div');
    card.className = 'tile-card';
    card.dataset.tileKey = spec.key;

    const inner = document.createElement('div');
    inner.className = 'tile-inner';

    const unknownFace = document.createElement('div');
    unknownFace.className = 'tile-face tile-face--unknown';
    unknownFace.textContent = '?';

    const knownFace = document.createElement('div');
    knownFace.className = 'tile-face tile-face--known';
    knownFace.textContent = spec.known ? spec.letter : (prevState && prevState.letter ? prevState.letter : '');

    inner.appendChild(unknownFace);
    inner.appendChild(knownFace);
    card.appendChild(inner);

    const reduced = prefersReducedMotion();
    const becameKnown = spec.known && allowFlip && (!prevState || !prevState.known || prevState.letter !== spec.letter);
    const becameUnknown = !spec.known && allowFlip && Boolean(prevState && prevState.known);

    if (becameKnown && !reduced) {
      // Start at unknown face, flip to known on next frame (400 ms 3D rotateX)
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          card.classList.add('is-known');
        });
      });
    } else if (becameUnknown && !reduced) {
      // Start showing previous known letter without transition, then flip back to unknown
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
      const known = letterOrNull !== null && letterOrNull !== undefined && letterOrNull !== '' && letterOrNull !== '_';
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

  function renderStars(attemptsLeft, maxAttempts) {
    const total = Number(maxAttempts) || 0;
    const left = Math.max(0, Math.min(total, Number(attemptsLeft) || 0));
    attemptStarsEl.setAttribute('aria-label', `${left} of ${total} attempts remaining`);

    if (total !== starMaxCount || attemptStarsEl.children.length !== total) {
      attemptStarsEl.innerHTML = '';
      starMaxCount = total;
      lastAttemptsLeft = null;
      for (let i = 0; i < total; i++) {
        const star = document.createElement('span');
        const isLit = i < left;
        star.className = isLit ? 'star star--active' : 'star star--used';
        star.textContent = isLit ? '✦' : '✧';
        star.setAttribute('aria-hidden', 'true');
        attemptStarsEl.appendChild(star);
      }
      lastAttemptsLeft = left;
      return;
    }

    const prev = lastAttemptsLeft === null ? left : lastAttemptsLeft;
    const nodes = attemptStarsEl.children;

    for (let i = 0; i < total; i++) {
      const star = nodes[i];
      const wasLit = i < prev;
      const isLit = i < left;

      star.classList.remove('star--falling', 'star--restored');

      if (wasLit && !isLit) {
        star.textContent = '✧';
        star.classList.remove('star--active');
        star.classList.add('star--used');
        if (!prefersReducedMotion()) {
          void star.offsetWidth;
          star.classList.add('star--falling');
        }
      } else if (!wasLit && isLit) {
        star.textContent = '✦';
        star.classList.remove('star--used');
        star.classList.add('star--active');
        if (!prefersReducedMotion()) {
          void star.offsetWidth;
          star.classList.add('star--restored');
        }
      } else {
        star.textContent = isLit ? '✦' : '✧';
        star.classList.toggle('star--active', isLit);
        star.classList.toggle('star--used', !isLit);
      }
    }

    lastAttemptsLeft = left;
  }

  function startTypewriter(text) {
    cancelTypewriter();
    const full = String(text || '');
    typewriterFullText = full;
    questionTextEl.classList.remove('question-text--thinking');
    questionTextEl.setAttribute('aria-label', full);

    if (!full || prefersReducedMotion()) {
      questionTextEl.textContent = full;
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

    const stepMs = Math.min(22, Math.max(10, Math.floor(620 / full.length)));
    typewriterTimer = setInterval(() => {
      index += 1;
      if (index >= full.length) {
        finishTypewriter();
        return;
      }
      revealedSpan.textContent = full.slice(0, index);
      pendingSpan.textContent = full.slice(index);
    }, stepMs);
  }

  function revealTurn(msg) {
    pendingRevealTimer = null;
    pauseNextTurn = false;
    setWaiting(false);

    gameNoticeEl.textContent = '';
    gameCategoryEl.textContent = currentCategory || '';
    gameCandidatesEl.textContent =
      typeof msg.candidatesLeft === 'number'
        ? `${msg.candidatesLeft} ${msg.candidatesLeft === 1 ? 'word' : 'words'} left`
        : '';

    renderStars(msg.attemptsLeft, msg.maxAttempts);
    ball.clearGoldBurst();
    ball.setShudder(false);
    ball.setShattered(false);
    setBallState(expressionForTurn(msg), cracksForAttemptsLeft(msg.attemptsLeft));

    turnBadgeEl.hidden = msg.kind !== 'guess';
    startTypewriter(msg.text || '');
    renderTileRow(msg.pattern, msg.hints);
    renderLetterStrip(msg.hints);

    showScreen('game');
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

  // ---- Result screen + Phase 3 Win & Lose animations ----
  function completeResultAnimation() {
    if (!resultAnimActive) return;

    if (resultAnimKind === 'won') {
      for (const card of resultWordTilesEl.querySelectorAll('.tile-card')) {
        card.classList.add('is-known');
      }
    } else if (resultAnimKind === 'lost') {
      if (!ball.isShattered()) {
        ball.setShudder(false);
        ball.setShattered(true);
      }
    }

    clearResultTimers();
    resultSkipHintEl.hidden = true;
    resultActionsEl.hidden = false;
    syncDebugHighlight();
  }

  function startWinAnimation(word) {
    const cleanWord = String(word || '').trim().toUpperCase();
    resultWordTilesEl.innerHTML = '';

    restoreIntactBall('triumph', 0);
    ball.triggerGoldBurst();

    const cards = [];
    if (cleanWord) {
      resultWordTilesEl.setAttribute('aria-label', `Secret word: ${cleanWord}`);
      for (let i = 0; i < cleanWord.length; i++) {
        const card = createTileCard(
          { key: `win:${i}`, known: false, letter: cleanWord[i] },
          null,
          false
        );
        // Set known face letter for staggered flip reveal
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
      scheduleResultTimer(completeResultAnimation, 450);
      return;
    }

    requestAnimationFrame(() => {
      const center = ball.getActiveBallCenter();
      particles.burstWin(center.x, center.y);
    });

    const staggerMs = 110;
    const baseDelay = 240;
    cards.forEach((card, idx) => {
      scheduleResultTimer(() => {
        card.classList.add('is-known');
      }, baseDelay + idx * staggerMs);
    });

    const totalMs = Math.max(1950, baseDelay + cards.length * staggerMs + 500);
    scheduleResultTimer(completeResultAnimation, totalMs);
  }

  function startLoseAnimation() {
    resultWordTilesEl.innerHTML = '';
    resultWordTilesEl.hidden = true;

    ball.clearGoldBurst();
    ball.setShattered(false);
    setBallState('shocked', 4);

    resultAnimActive = true;
    resultAnimKind = 'lost';
    resultActionsEl.hidden = true;
    resultSkipHintEl.hidden = false;

    if (prefersReducedMotion()) {
      scheduleResultTimer(() => {
        ball.setShattered(true);
      }, 280);
      scheduleResultTimer(completeResultAnimation, 650);
      return;
    }

    // Moment 1: Madame Orb looks shocked with spreading cracks & shudders before breaking
    ball.setShudder(true);

    // Moment 2: Glass shatters into SVG shards + sparks burst from ball center
    scheduleResultTimer(() => {
      ball.setShattered(true);
      const center = ball.getActiveBallCenter();
      particles.burstSparks(center.x, center.y);
      syncDebugHighlight();
    }, 650);

    // Moment 3: Show result buttons (~2 s total)
    scheduleResultTimer(completeResultAnimation, 2050);
  }

  function renderResult(msg) {
    cancelPendingReveal();
    cancelTypewriter();
    clearResultTimers();
    particles.stop();
    setWaiting(false);

    resultWordTilesEl.hidden = true;
    resultWordTilesEl.innerHTML = '';
    resultSkipHintEl.hidden = true;
    resultActionsEl.hidden = false;
    btnResultUndo.hidden = true;
    btnPlayAgain.hidden = !currentCategory;

    if (msg.result === 'won') {
      resultHeadingEl.textContent = 'Madame Orb Guessed It!';
      resultDetailEl.textContent = `Found in ${msg.attemptsUsed} of ${msg.maxAttempts} attempts.`;
      showScreen('result');
      startWinAnimation(msg.word);
    } else if (msg.result === 'lost') {
      if (typeof msg.maxAttempts === 'number') {
        renderStars(0, msg.maxAttempts);
      }
      resultHeadingEl.textContent = 'You Stumped Madame Orb!';
      resultDetailEl.textContent = `She used all ${msg.attemptsUsed} of ${msg.maxAttempts} attempts.`;
      showScreen('result');
      startLoseAnimation();
    } else if (msg.result === 'no_word_fits') {
      ball.clearGoldBurst();
      ball.setShudder(false);
      ball.setShattered(false);
      setBallState('confused');
      resultHeadingEl.textContent = 'No Word Fits';
      resultDetailEl.textContent =
        'No word in this category matches all of your answers. Did you answer something by mistake?';
      btnResultUndo.hidden = false;
      showScreen('result');
    } else {
      resultHeadingEl.textContent = 'Game Over';
      resultDetailEl.textContent = '';
      showScreen('result');
    }
  }

  function showEngineError(info) {
    cancelPendingReveal();
    cancelTypewriter();
    clearResultTimers();
    particles.stop();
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
    particles.stop();
    setWaiting(false);
    if (currentScreen === 'error') {
      showScreen('menu');
    }
  });

  // Clicking question panel finishes typewriter
  questionPanelEl.addEventListener('click', finishTypewriter);

  // Clicking anywhere on Result screen during animation skips ahead
  SCREENS.result.addEventListener('click', () => {
    if (resultAnimActive) {
      completeResultAnimation();
    }
  });

  // Menu actions
  btnPlay.addEventListener('click', () => {
    categoryListEl.innerHTML = '<p class="panel-body">Summoning categories...</p>';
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
    particles.stop();
    resetTileHistory();
    setWaiting(false);
    lastAttemptsLeft = null;
    starMaxCount = 0;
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

  // ---- Hidden dev preview panel (F2 or Ctrl+Shift+D) ----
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
          neverLetters: ['C', 'D', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'],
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

  function syncDebugHighlight() {
    if (!debugPanelEl || debugPanelEl.hidden) return;
    const expr = ball.getExpression();
    const cracks = String(ball.getCracks());
    for (const btn of debugExpressionsEl.querySelectorAll('button')) {
      btn.classList.toggle('is-active', btn.dataset.expr === expr);
    }
    for (const btn of debugCracksEl.querySelectorAll('button')) {
      btn.classList.toggle('is-active', btn.dataset.crack === cracks);
    }
  }

  function buildDebugPanel() {
    for (const name of ball.EXPRESSIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'debug-btn';
      btn.dataset.expr = name;
      btn.textContent = name;
      btn.addEventListener('click', () => {
        ball.setShattered(false);
        setBallState(name);
      });
      debugExpressionsEl.appendChild(btn);
    }

    for (let level = 0; level <= 4; level++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'debug-btn';
      btn.dataset.crack = String(level);
      btn.textContent = String(level);
      btn.addEventListener('click', () => {
        ball.setShattered(false);
        setBallState(null, level);
      });
      debugCracksEl.appendChild(btn);
    }

    debugCycleBtn.addEventListener('click', () => {
      ball.setShattered(false);
      const idx = ball.EXPRESSIONS.indexOf(ball.getExpression());
      const next = ball.EXPRESSIONS[(idx + 1) % ball.EXPRESSIONS.length];
      setBallState(next);
    });

    debugPlayWinBtn.addEventListener('click', () => {
      if (!currentCategory) currentCategory = 'Fruits';
      renderResult({
        type: 'end',
        result: 'won',
        attemptsUsed: 5,
        maxAttempts: 9,
        word: 'banana',
      });
    });

    debugPlayLoseBtn.addEventListener('click', () => {
      if (!currentCategory) currentCategory = 'Fruits';
      renderResult({
        type: 'end',
        result: 'lost',
        attemptsUsed: 9,
        maxAttempts: 9,
      });
    });

    debugResetBallBtn.addEventListener('click', () => {
      clearResultTimers();
      particles.stop();
      ball.reset();
      resultSkipHintEl.hidden = true;
      resultActionsEl.hidden = false;
      syncDebugHighlight();
    });

    for (const sample of FAKE_TURNS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'debug-btn';
      btn.textContent = sample.label;
      btn.addEventListener('click', () => {
        cancelPendingReveal();
        clearResultTimers();
        particles.stop();
        if (!currentCategory) currentCategory = 'Preview';
        revealTurn(sample.payload);
      });
      debugTurnsEl.appendChild(btn);
    }

    debugCloseBtn.addEventListener('click', () => {
      debugPanelEl.hidden = true;
    });
  }

  function toggleDebugPanel() {
    debugPanelEl.hidden = !debugPanelEl.hidden;
    if (!debugPanelEl.hidden) syncDebugHighlight();
  }

  buildLetterStrip();
  buildDebugPanel();

  // Keyboard shortcuts
  document.addEventListener('keydown', (event) => {
    if (
      event.key === 'F2' ||
      (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'd')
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

  restoreIntactBall('curious', 0);

  window.orb.checkEngine().then((status) => {
    if (status && status.status === 'error') {
      showEngineError(status.error);
    }
  });
})();
