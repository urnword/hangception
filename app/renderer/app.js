'use strict';

// Screen state machine + Phase 2 ball expressions, attempt stars, cracks, and typewriter text.
// No game logic lives here — all questions, guesses, patterns, and attempt counts come from the C++ engine.
(function () {
  const CONFIDENT_CANDIDATES_THRESHOLD = 10;
  const NERVOUS_ATTEMPTS_THRESHOLD = 3;
  const THINKING_PAUSE_MS = 620; // Display-only pause (500-800 ms) before revealing a new turn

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
  const tileRowEl = document.getElementById('tile-row');
  const gameNoticeEl = document.getElementById('game-notice');
  const btnYes = document.getElementById('btn-yes');
  const btnNo = document.getElementById('btn-no');
  const btnUndo = document.getElementById('btn-undo');
  const btnMenu = document.getElementById('btn-menu');

  // Result screen elements
  const resultHeadingEl = document.getElementById('result-heading');
  const resultWordEl = document.getElementById('result-word');
  const resultDetailEl = document.getElementById('result-detail');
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

  const ball = window.MadameBall;
  ball.mountAll();

  let currentScreen = 'menu';
  let currentCategory = null;
  let waitingForEngine = false;

  // Star tracking (for drop/restore animation without losing DOM state)
  let starMaxCount = 0;
  let lastAttemptsLeft = null;

  // Display-only timers (thinking pause & typewriter)
  let pauseNextTurn = false;
  let thinkingStartedAt = 0;
  let pendingRevealTimer = null;
  let typewriterTimer = null;
  let typewriterFullText = '';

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

  function setBallState(expression, cracks) {
    if (expression) ball.setExpression(expression);
    if (typeof cracks === 'number') ball.setCracks(cracks);
    syncDebugHighlight();
  }

  // Pure expression mapping from engine turn data (Section 7)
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

  // Hairline cracks: 0 when attemptsLeft > 3; 1 at 3 left, 2 at 2 left, 3 at 1 left
  function cracksForAttemptsLeft(attemptsLeft) {
    if (typeof attemptsLeft !== 'number' || attemptsLeft > NERVOUS_ATTEMPTS_THRESHOLD) {
      return 0;
    }
    return Math.max(0, Math.min(3, NERVOUS_ATTEMPTS_THRESHOLD - attemptsLeft + 1));
  }

  function showScreen(name) {
    currentScreen = name;
    for (const [key, el] of Object.entries(SCREENS)) {
      el.classList.toggle('active', key === name);
    }
    if (name === 'menu') {
      setBallState('curious', 0);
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
        lastAttemptsLeft = null;
        starMaxCount = 0;
        gameNoticeEl.textContent = '';
        gameCategoryEl.textContent = currentCategory;
        gameCandidatesEl.textContent = '';
        tileRowEl.hidden = true;
        attemptStarsEl.innerHTML = '';
        setBallState('thinking', 0);
        turnBadgeEl.hidden = true;
        questionTextEl.classList.add('question-text--thinking');
        questionTextEl.textContent = 'Peering into the mist...';
        showScreen('game');
        sendCommand({ cmd: 'start', category: item.name }, { withThinking: true });
      });

      categoryListEl.appendChild(card);
    }
  }

  // Persistent star nodes so newly used stars dim & drop away and restored stars rise back on Undo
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
        // Attempt just used: dim and drop away
        star.textContent = '✧';
        star.classList.remove('star--active');
        star.classList.add('star--used');
        if (!prefersReducedMotion()) {
          void star.offsetWidth; // restart animation cleanly if re-triggered
          star.classList.add('star--falling');
        }
      } else if (!wasLit && isLit) {
        // Undo: restore star cleanly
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

  function renderPattern(pattern) {
    tileRowEl.innerHTML = '';
    if (pattern === null || pattern === undefined || pattern === '') {
      tileRowEl.hidden = true;
      return;
    }

    const tokens = String(pattern).trim().split(/\s+/);
    for (const token of tokens) {
      const tile = document.createElement('div');
      if (token === '_') {
        tile.className = 'tile tile--unknown';
        tile.textContent = '?';
      } else {
        tile.className = 'tile tile--known';
        tile.textContent = token;
      }
      tileRowEl.appendChild(tile);
    }
    tileRowEl.hidden = false;
  }

  // Typewriter effect that reserves full layout height and stays readable/accessible at all times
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
    setBallState(expressionForTurn(msg), cracksForAttemptsLeft(msg.attemptsLeft));

    turnBadgeEl.hidden = msg.kind !== 'guess';
    startTypewriter(msg.text || '');
    renderPattern(msg.pattern);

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

  function renderResult(msg) {
    cancelPendingReveal();
    cancelTypewriter();
    setWaiting(false);
    resultWordEl.hidden = true;
    resultWordEl.textContent = '';
    btnResultUndo.hidden = true;

    if (msg.result === 'won') {
      setBallState('triumph', 0);
      resultHeadingEl.textContent = 'Madame Orb Guessed It!';
      if (msg.word) {
        resultWordEl.textContent = String(msg.word).toUpperCase();
        resultWordEl.hidden = false;
      }
      resultDetailEl.textContent = `Found in ${msg.attemptsUsed} of ${msg.maxAttempts} attempts.`;
    } else if (msg.result === 'lost') {
      if (typeof msg.maxAttempts === 'number') {
        renderStars(0, msg.maxAttempts);
      }
      setBallState('shocked', 4);
      resultHeadingEl.textContent = 'You Stumped Madame Orb!';
      resultDetailEl.textContent = `She used all ${msg.attemptsUsed} of ${msg.maxAttempts} attempts.`;
    } else if (msg.result === 'no_word_fits') {
      setBallState('confused');
      resultHeadingEl.textContent = 'No Word Fits';
      resultDetailEl.textContent =
        'No word in this category matches all of your answers. Did you answer something by mistake?';
      btnResultUndo.hidden = false;
    } else {
      resultHeadingEl.textContent = 'Game Over';
      resultDetailEl.textContent = '';
    }

    btnPlayAgain.hidden = !currentCategory;
    showScreen('result');
  }

  function showEngineError(info) {
    cancelPendingReveal();
    cancelTypewriter();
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
    setWaiting(false);
    if (currentScreen === 'error') {
      showScreen('menu');
    }
  });

  // Clicking the question panel finishes the typewriter immediately
  questionPanelEl.addEventListener('click', finishTypewriter);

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
    lastAttemptsLeft = null;
    starMaxCount = 0;
    tileRowEl.hidden = true;
    attemptStarsEl.innerHTML = '';
    setBallState('thinking', 0);
    turnBadgeEl.hidden = true;
    questionTextEl.classList.add('question-text--thinking');
    questionTextEl.textContent = 'Peering into the mist...';
    showScreen('game');
    sendCommand({ cmd: 'start', category: currentCategory }, { withThinking: true });
  });

  btnResultMenu.addEventListener('click', backToMenu);

  // Error screen action
  btnRestart.addEventListener('click', () => {
    window.orb.restart();
  });

  // ---- Hidden dev expression preview panel (toggle with F2 or Ctrl+Shift+D) ----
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
        setBallState(null, level);
      });
      debugCracksEl.appendChild(btn);
    }

    debugCycleBtn.addEventListener('click', () => {
      const idx = ball.EXPRESSIONS.indexOf(ball.getExpression());
      const next = ball.EXPRESSIONS[(idx + 1) % ball.EXPRESSIONS.length];
      setBallState(next);
    });

    debugCloseBtn.addEventListener('click', () => {
      debugPanelEl.hidden = true;
    });
  }

  function toggleDebugPanel() {
    debugPanelEl.hidden = !debugPanelEl.hidden;
    if (!debugPanelEl.hidden) syncDebugHighlight();
  }

  buildDebugPanel();

  // Keyboard shortcuts: Y yes, N no, U undo, Esc menu; F2 / Ctrl+Shift+D for expression preview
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

  // Initial ball state on menu
  setBallState('curious', 0);

  // Check if the engine already failed before the renderer finished loading
  window.orb.checkEngine().then((status) => {
    if (status && status.status === 'error') {
      showEngineError(status.error);
    }
  });
})();
