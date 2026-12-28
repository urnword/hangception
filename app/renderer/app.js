'use strict';

// Screen state machine, transitions, thin attempt ring, orb focus/strain mapping,
// voice copy, sound integration, Dictionary browser, Rules, tiles & A-Z strip, and F2 dev panel.
// No game logic lives here — all questions, guesses, patterns, hints, words, and attempt counts come from the C++ engine.
(function () {
  const LOW_ATTEMPTS_THRESHOLD = 3;
  const THINKING_PAUSE_MS = 620;
  const SCREEN_FADE_HALF_MS = 95;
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
  const btnRules = document.getElementById('btn-rules');
  const btnDictionary = document.getElementById('btn-dictionary');
  const btnExit = document.getElementById('btn-exit');
  const menuVolumeSliderEl = document.getElementById('menu-volume-slider');
  const btnMenuMute = document.getElementById('btn-menu-mute');

  // Category screen elements
  const categoryListEl = document.getElementById('category-list');
  const btnCategoriesBack = document.getElementById('btn-categories-back');

  // Game screen elements
  const gameOrbSlotEl = SCREENS.game.querySelector('[data-orb-slot]');
  const gameInfoBlockEl = document.getElementById('game-info-block');
  const questionAreaEl = document.getElementById('question-area');
  const questionLeadEl = document.getElementById('question-lead');
  const questionTextEl = document.getElementById('question-text');
  const tileAreaEl = document.getElementById('tile-area');
  const lengthBadgeEl = document.getElementById('length-badge');
  const tileRowEl = document.getElementById('tile-row');
  const tileEndChipEl = document.getElementById('tile-end-chip');
  const tileRowSummaryEl = document.getElementById('tile-row-summary');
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
  const volumeSliderEl = document.getElementById('volume-slider');
  const btnMute = document.getElementById('btn-mute');

  // Result screen elements
  const resultBlockEl = document.getElementById('result-block');
  const resultPrefixEl = document.getElementById('result-prefix');
  const resultHeadingEl = document.getElementById('result-heading');
  const resultWordTilesEl = document.getElementById('result-word-tiles');
  const resultDetailEl = document.getElementById('result-detail');
  const resultSkipHintEl = document.getElementById('result-skip-hint');
  const resultActionsEl = document.getElementById('result-actions');
  const btnResultUndo = document.getElementById('btn-result-undo');
  const btnPlayAgain = document.getElementById('btn-play-again');
  const btnResultMenu = document.getElementById('btn-result-menu');

  // Dictionary & Rules elements
  const dictCountEl = document.getElementById('dict-count');
  const dictTabsEl = document.getElementById('dict-tabs');
  const dictSearchEl = document.getElementById('dict-search');
  const dictSearchClearEl = document.getElementById('dict-search-clear');
  const dictListEl = document.getElementById('dict-list');
  const btnDictionaryBack = document.getElementById('btn-dictionary-back');
  const btnRulesBack = document.getElementById('btn-rules-back');

  // Error screen elements
  const errorTitleEl = document.getElementById('error-title');
  const errorMessageEl = document.getElementById('error-message');
  const errorDetailEl = document.getElementById('error-detail');
  const btnRestart = document.getElementById('btn-restart');

  // Helper drawer elements (fixed top-right chip & translucent HUD drawer, game screen only)
  const wordInfoRootEl = document.getElementById('wordinfo-root');
  const btnWordInfoChip = document.getElementById('btn-wordinfo-chip');
  const wordInfoPanelEl = document.getElementById('wordinfo-panel');
  const btnWordInfoClose = document.getElementById('btn-wordinfo-close');
  const btnHelperHow = document.getElementById('btn-helper-how');
  const wordInfoInputEl = document.getElementById('wordinfo-input');
  const wordInfoListboxEl = document.getElementById('wordinfo-listbox');
  const wordInfoCardWrapEl = document.getElementById('wordinfo-card-wrap');
  const wordInfoPlaceholderEl = document.getElementById('wordinfo-placeholder');
  const wordInfoCardEl = document.getElementById('wordinfo-card');
  const wordInfoNoteEl = document.getElementById('wordinfo-note');
  const wordInfoValEls = {
    length: document.getElementById('wi-val-length'),
    starts: document.getElementById('wi-val-starts'),
    ends: document.getElementById('wi-val-ends'),
    startsVowel: document.getElementById('wi-val-starts-vowel'),
    endsVowel: document.getElementById('wi-val-ends-vowel'),
    vowels: document.getElementById('wi-val-vowels'),
    contains: document.getElementById('wi-val-contains'),
    double: document.getElementById('wi-val-double'),
    repeat: document.getElementById('wi-val-repeat'),
  };

  // First-time Helper tutorial dialog elements
  const helperTutorialBackdropEl = document.getElementById('helper-tutorial-backdrop');
  const helperTutorialDialogEl = document.getElementById('helper-tutorial-dialog');
  const btnHelperTutorialDismiss = document.getElementById('btn-helper-tutorial-dismiss');

  // Dev preview panel elements (disabled in packaged builds)
  const debugPanelEl = document.getElementById('debug-panel');
  const debugStatesEl = document.getElementById('debug-states');
  const debugCycleBtn = document.getElementById('debug-cycle');
  const debugResetBtn = document.getElementById('debug-reset');
  const debugCloseBtn = document.getElementById('debug-close');
  const debugSoundsEl = document.getElementById('debug-sounds');
  const debugSampleStepBtn = document.getElementById('debug-sample-step');
  const debugSampleBackBtn = document.getElementById('debug-sample-back');
  const debugSampleStatusEl = document.getElementById('debug-sample-status');
  const debugLayoutCheckBtn = document.getElementById('debug-layout-check');
  const debugLayoutReportEl = document.getElementById('debug-layout-report');
  const debugWordInfoStatusEl = document.getElementById('debug-wordinfo-status');
  const debugWordInfoSampleBtn = document.getElementById('debug-wordinfo-sample');
  const debugHelperShowTutorialBtn = document.getElementById('debug-helper-show-tutorial');
  const debugHelperResetTutorialBtn = document.getElementById('debug-helper-reset-tutorial');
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
  const voice = window.Voice;
  const audio = window.AudioEngine;
  const wordInfoLib = window.WordInfo;
  const ringGroup = orb.getAttemptRingGroup();

  let currentScreen = 'menu';
  let displayedScreen = 'menu';
  let hasInitializedScreen = false;
  let screenFadeTimer = null;

  const menuNavEl = document.querySelector('.menu-buttons');
  const menuButtons = [btnPlay, btnRules, btnDictionary, btnExit];
  let menuSelectedIndex = 0;
  let menuKeydownAttached = false;

  let categoryCards = [];
  let categorySelectedIndex = 0;
  let categoryKeydownAttached = false;

  const resultButtons = [btnResultUndo, btnPlayAgain, btnResultMenu];
  let resultSelectedIndex = 0;
  let resultKeydownAttached = false;

  let currentCategory = null;
  let waitingForEngine = false;
  let statusLineVisible = true;
  let devPanelAllowed = false;

  // Categories & Dictionary display cache
  let cachedCategories = null;
  let pendingCategoryTarget = 'categories'; // 'categories' | 'dictionary'
  let dictActiveCategory = null;
  const dictWordsCache = new Map(); // categoryName -> string[]

  // Game focus / attempt ring / voice UI tracking
  let gameStartCandidates = null;
  let hintsBaseline = null; // { startMinLength, startMaxLength, startAlways: Set, startNever: Set } | null
  let hintsBaselineCaptured = false;
  let sampleGameIndex = -1;
  let ringSegmentCount = 0;
  let ringSegments = [];
  let activeTurnKind = 'question';
  let wrongGuessPending = false;

  // Helper state (word is in-memory only for current game; never persisted, logged, or sent to engine)
  const WORDINFO_DEBOUNCE_MS = 100;
  const WORDINFO_NOT_IN_LIST_MSG = "not in this category's list";
  const HELPER_TUTORIAL_STORAGE_KEY = 'hangception_helper_tutorial_dismissed';
  const HELPER_TUTORIAL_DELAY_MS = 700;
  const HELPER_TUTORIAL_GUARD_MS = 400;
  let wordInfoPanelOpen = false;
  let wordInfoValue = '';
  let wordInfoDebounceTimer = null;
  let wordInfoSuggestions = [];
  let wordInfoActiveOptionIndex = -1;
  let wordInfoListboxOpen = false;

  // Helper tutorial state (in-memory per app session; shows again on every new launch)
  let helperTutorialOpen = false;
  let helperTutorialShownAt = 0;
  let helperTutorialDelayTimer = null;
  let helperTutorialSessionDismissed = false;
  let helperTutorialPersistOnDismiss = true;
  let helperTutorialReturnFocusEl = null;
  let helperTutorialSavedTabIndexes = [];

  // Clear any legacy persisted dismissal flag so the tutorial shows on each new session
  try {
    window.localStorage.removeItem(HELPER_TUTORIAL_STORAGE_KEY);
  } catch (_) {
    // ignore storage errors
  }

  // Persistent tile row slot pool (never removed from DOM)
  let tileSlotEntries = [];
  let activeTileCount = 0;
  let tileHistoryReady = false;
  let lengthLocked = false;

  // Game info block entrance / turn crossfade state
  let gameEnteredAt = 0;
  let gameBlockEntered = false;
  let hasShownTurnInGame = false;
  let blockEntranceTimer = null;
  let blockSettleTimer = null;
  let turnSwapTimer = null;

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
  const RESULT_KEY_GUARD_MS = 400;
  let resultAnimActive = false;
  let resultAnimKind = null; // 'won' | 'lost' | 'no_word_fits' | 'finished' | null
  let resultActiveButtons = [];
  let resultButtonsVisible = false;
  let resultButtonsShownAt = 0;
  let resultActionInFlight = false;
  let resultTilePool = [];
  let resultTileCount = 0;
  let resultTimers = [];

  function prefersReducedMotion() {
    return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  }

  function isEditableElement(el) {
    if (!el) return false;
    const tag = el.tagName;
    if (tag === 'TEXTAREA') return true;
    return tag === 'INPUT' && el.type !== 'range' && el.type !== 'button';
  }

  // ---- Helper drawer (pure UI, in-memory word only, never touches engine or game state) ----
  function isHelperTutorialDismissed() {
    return helperTutorialSessionDismissed;
  }

  function setHelperTutorialDismissedFlag(dismissed) {
    helperTutorialSessionDismissed = Boolean(dismissed);
  }

  function cancelHelperTutorialTimer() {
    if (helperTutorialDelayTimer !== null) {
      clearTimeout(helperTutorialDelayTimer);
      helperTutorialDelayTimer = null;
    }
  }

  function setGameBehindTutorialInert(isInert) {
    const gameEl = SCREENS.game;
    const targets = [];
    if (gameEl) {
      targets.push(...gameEl.querySelectorAll('button, input, [tabindex]'));
    }
    if (wordInfoRootEl) {
      targets.push(...wordInfoRootEl.querySelectorAll('button, input, [tabindex]'));
    }

    if (isInert) {
      helperTutorialSavedTabIndexes = [];
      for (const el of targets) {
        helperTutorialSavedTabIndexes.push({
          el,
          tabIndex: el.getAttribute('tabindex'),
          pointerEvents: el.style.pointerEvents,
        });
        el.setAttribute('tabindex', '-1');
        el.style.pointerEvents = 'none';
      }
      if (gameEl) gameEl.style.pointerEvents = 'none';
      if (wordInfoRootEl) wordInfoRootEl.style.pointerEvents = 'none';
    } else {
      for (const entry of helperTutorialSavedTabIndexes) {
        if (!entry.el) continue;
        if (entry.tabIndex === null) {
          entry.el.removeAttribute('tabindex');
        } else {
          entry.el.setAttribute('tabindex', entry.tabIndex);
        }
        entry.el.style.pointerEvents = entry.pointerEvents;
      }
      helperTutorialSavedTabIndexes = [];
      if (gameEl) gameEl.style.pointerEvents = '';
      if (wordInfoRootEl) wordInfoRootEl.style.pointerEvents = '';
      syncWordInfoRootVisibility(currentScreen === 'game');
    }
  }

  function openHelperTutorial(options) {
    const opts = options || {};
    if (!helperTutorialBackdropEl || !helperTutorialDialogEl) return;
    if (helperTutorialOpen) return;

    cancelHelperTutorialTimer();
    if (wordInfoPanelOpen) {
      closeWordInfoPanel({ returnFocus: false });
    }
    helperTutorialPersistOnDismiss = opts.persist !== false;
    helperTutorialReturnFocusEl = opts.returnFocusTo || btnWordInfoChip;
    helperTutorialOpen = true;
    helperTutorialShownAt = performance.now();

    if (btnHelperTutorialDismiss) btnHelperTutorialDismiss.tabIndex = 0;
    setGameBehindTutorialInert(true);

    helperTutorialBackdropEl.classList.add('is-open');
    helperTutorialBackdropEl.setAttribute('aria-hidden', 'false');
  }

  function closeHelperTutorial(options) {
    const opts = options || {};
    if (!helperTutorialOpen) return;

    const persist = opts.skipPersist ? false : helperTutorialPersistOnDismiss;
    if (persist) {
      setHelperTutorialDismissedFlag(true);
    }

    helperTutorialOpen = false;
    helperTutorialShownAt = 0;

    if (helperTutorialBackdropEl) {
      helperTutorialBackdropEl.classList.remove('is-open');
      helperTutorialBackdropEl.setAttribute('aria-hidden', 'true');
    }
    if (btnHelperTutorialDismiss) {
      btnHelperTutorialDismiss.blur();
      btnHelperTutorialDismiss.tabIndex = -1;
    }
    setGameBehindTutorialInert(false);

    if (opts.returnFocus !== false && currentScreen === 'game') {
      const target = helperTutorialReturnFocusEl || btnWordInfoChip;
      if (target && typeof target.focus === 'function') {
        target.focus();
      }
    }
    helperTutorialReturnFocusEl = null;
  }

  function scheduleHelperTutorialIfNeeded() {
    cancelHelperTutorialTimer();
    if (currentScreen !== 'game' || helperTutorialOpen) return;
    if (isHelperTutorialDismissed()) return;

    helperTutorialDelayTimer = setTimeout(() => {
      helperTutorialDelayTimer = null;
      if (currentScreen !== 'game' || helperTutorialOpen) return;
      if (isHelperTutorialDismissed()) return;
      openHelperTutorial({ persist: true, returnFocusTo: btnWordInfoChip });
    }, HELPER_TUTORIAL_DELAY_MS);
  }

  function updateHelperOrbOverlap() {
    if (!wordInfoPanelEl || !gameOrbSlotEl || currentScreen !== 'game') return;
    const pr = wordInfoPanelEl.getBoundingClientRect();
    const or = gameOrbSlotEl.getBoundingClientRect();
    const overlaps =
      pr.left < or.right + 12 &&
      pr.right > or.left - 12 &&
      pr.top < or.bottom + 12 &&
      pr.bottom > or.top - 12;
    wordInfoPanelEl.classList.toggle('is-orb-overlap', overlaps);
  }

  function getCategoryWordList() {
    if (!currentCategory) return null;
    if (dictWordsCache.has(currentCategory)) return dictWordsCache.get(currentCategory);
    const targetLower = currentCategory.toLowerCase();
    for (const [key, list] of dictWordsCache.entries()) {
      if (key.toLowerCase() === targetLower) return list;
    }
    return null;
  }

  function syncWordInfoPanelFocusable() {
    const active = currentScreen === 'game' && wordInfoPanelOpen && !helperTutorialOpen;
    const ti = active ? 0 : -1;
    if (btnWordInfoClose) btnWordInfoClose.tabIndex = ti;
    if (wordInfoInputEl) wordInfoInputEl.tabIndex = ti;
    if (btnHelperHow) btnHelperHow.tabIndex = ti;
  }

  function syncWordInfoRootVisibility(isGame) {
    if (!wordInfoRootEl) return;
    wordInfoRootEl.classList.toggle('is-game-visible', isGame);
    wordInfoRootEl.setAttribute('aria-hidden', isGame ? 'false' : 'true');
    if (btnWordInfoChip) btnWordInfoChip.tabIndex = isGame && !helperTutorialOpen ? 0 : -1;
    syncWordInfoPanelFocusable();
  }

  function closeWordInfoListbox() {
    wordInfoListboxOpen = false;
    wordInfoSuggestions = [];
    wordInfoActiveOptionIndex = -1;
    if (wordInfoListboxEl) {
      wordInfoListboxEl.classList.remove('is-open');
      wordInfoListboxEl.innerHTML = '';
    }
    if (wordInfoInputEl) {
      wordInfoInputEl.setAttribute('aria-expanded', 'false');
      wordInfoInputEl.removeAttribute('aria-activedescendant');
    }
  }

  function setWordInfoActiveOption(index) {
    if (!wordInfoListboxEl || wordInfoSuggestions.length === 0) {
      wordInfoActiveOptionIndex = -1;
      if (wordInfoInputEl) wordInfoInputEl.removeAttribute('aria-activedescendant');
      return;
    }
    const len = wordInfoSuggestions.length;
    wordInfoActiveOptionIndex = ((index % len) + len) % len;
    const items = wordInfoListboxEl.querySelectorAll('.wordinfo-option');
    items.forEach((li, i) => {
      const selected = i === wordInfoActiveOptionIndex;
      li.classList.toggle('is-active', selected);
      li.setAttribute('aria-selected', selected ? 'true' : 'false');
    });
    if (wordInfoInputEl) {
      wordInfoInputEl.setAttribute('aria-activedescendant', `wordinfo-opt-${wordInfoActiveOptionIndex}`);
    }
  }

  function setWordInfoRowValue(el, text) {
    if (!el) return;
    el.textContent = text;
    if (text) {
      el.title = text;
    } else {
      el.removeAttribute('title');
    }
  }

  function renderWordInfoFacts(rawInput) {
    const text = typeof rawInput === 'string' ? rawInput : '';
    wordInfoValue = text;
    const trimmed = text.trim();
    const facts = wordInfoLib && typeof wordInfoLib.describeWord === 'function'
      ? wordInfoLib.describeWord(text)
      : null;

    if (!facts || facts.isEmpty) {
      if (wordInfoCardWrapEl) wordInfoCardWrapEl.classList.add('is-empty');
      if (wordInfoCardEl) wordInfoCardEl.setAttribute('aria-hidden', 'true');
      if (wordInfoPlaceholderEl) {
        wordInfoPlaceholderEl.textContent = trimmed === '' ? 'type a word' : 'no letters';
        wordInfoPlaceholderEl.removeAttribute('aria-hidden');
      }
      for (const el of Object.values(wordInfoValEls)) {
        setWordInfoRowValue(el, '');
      }
    } else {
      if (wordInfoCardWrapEl) wordInfoCardWrapEl.classList.remove('is-empty');
      if (wordInfoCardEl) wordInfoCardEl.setAttribute('aria-hidden', 'false');
      if (wordInfoPlaceholderEl) wordInfoPlaceholderEl.setAttribute('aria-hidden', 'true');

      setWordInfoRowValue(wordInfoValEls.length, String(facts.length));
      setWordInfoRowValue(wordInfoValEls.starts, facts.startsWith);
      setWordInfoRowValue(wordInfoValEls.ends, facts.endsWith);
      setWordInfoRowValue(wordInfoValEls.startsVowel, facts.startsWithVowel ? 'Yes' : 'No');
      setWordInfoRowValue(wordInfoValEls.endsVowel, facts.endsWithVowel ? 'Yes' : 'No');
      setWordInfoRowValue(
        wordInfoValEls.vowels,
        facts.vowelCount > 0 ? `${facts.vowelCount}\u00A0 (${facts.vowels.join(', ')})` : '0'
      );
      setWordInfoRowValue(wordInfoValEls.contains, facts.contains.join(', '));
      setWordInfoRowValue(
        wordInfoValEls.double,
        facts.hasDoubleLetters ? `Yes (${facts.doublePairs.join(', ')})` : 'No'
      );
      setWordInfoRowValue(
        wordInfoValEls.repeat,
        facts.hasRepeatedLetters ? `Yes (${facts.repeatedLetters.join(', ')})` : 'No'
      );
    }

    // Quiet --dim note under the card when a non-empty word is not in the category's cached list
    const words = getCategoryWordList();
    let showNotInList = false;
    if (trimmed !== '' && Array.isArray(words)) {
      const cleaned = facts ? facts.cleaned : trimmed.toLowerCase();
      const inList = words.some((w) => w.toLowerCase() === cleaned);
      showNotInList = !inList;
    }

    if (wordInfoNoteEl) {
      wordInfoNoteEl.textContent = showNotInList ? WORDINFO_NOT_IN_LIST_MSG : '';
      wordInfoNoteEl.classList.toggle('is-visible', showNotInList);
    }
  }

  function scheduleWordInfoFactsUpdate(rawInput) {
    if (wordInfoDebounceTimer !== null) {
      clearTimeout(wordInfoDebounceTimer);
      wordInfoDebounceTimer = null;
    }
    wordInfoDebounceTimer = setTimeout(() => {
      wordInfoDebounceTimer = null;
      renderWordInfoFacts(rawInput);
    }, WORDINFO_DEBOUNCE_MS);
  }

  function flushWordInfoFactsUpdate(rawInput) {
    if (wordInfoDebounceTimer !== null) {
      clearTimeout(wordInfoDebounceTimer);
      wordInfoDebounceTimer = null;
    }
    renderWordInfoFacts(rawInput);
  }

  function selectWordInfoSuggestion(word) {
    if (wordInfoInputEl) {
      wordInfoInputEl.value = word;
    }
    closeWordInfoListbox();
    flushWordInfoFactsUpdate(word);
  }

  function updateWordInfoAutocomplete() {
    if (!wordInfoInputEl) return;
    const q = wordInfoInputEl.value.trim().toLowerCase();
    if (q === '') {
      closeWordInfoListbox();
      return;
    }

    const words = getCategoryWordList();
    if (!Array.isArray(words) || words.length === 0) {
      closeWordInfoListbox();
      return;
    }

    const prefixMatches = [];
    const subMatches = [];
    for (const w of words) {
      const lower = w.toLowerCase();
      if (lower.startsWith(q)) {
        prefixMatches.push(w);
      } else if (lower.includes(q)) {
        subMatches.push(w);
      }
    }
    const matches = prefixMatches.concat(subMatches).slice(0, 6);

    if (matches.length === 0) {
      closeWordInfoListbox();
      return;
    }

    wordInfoSuggestions = matches;
    wordInfoActiveOptionIndex = -1;
    wordInfoListboxEl.innerHTML = '';

    matches.forEach((word, idx) => {
      const li = document.createElement('li');
      li.id = `wordinfo-opt-${idx}`;
      li.className = 'wordinfo-option';
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', 'false');
      li.textContent = word;
      li.addEventListener('mouseenter', () => {
        setWordInfoActiveOption(idx);
      });
      li.addEventListener('mousedown', (event) => {
        event.preventDefault();
        selectWordInfoSuggestion(word);
      });
      wordInfoListboxEl.appendChild(li);
    });

    wordInfoListboxOpen = true;
    wordInfoListboxEl.classList.add('is-open');
    wordInfoInputEl.setAttribute('aria-expanded', 'true');
    wordInfoInputEl.removeAttribute('aria-activedescendant');
  }

  function openWordInfoPanel(options) {
    const opts = options || {};
    if (currentScreen !== 'game' || !wordInfoPanelEl) return;
    wordInfoPanelOpen = true;
    updateHelperOrbOverlap();
    wordInfoPanelEl.classList.add('is-open');
    wordInfoPanelEl.setAttribute('aria-hidden', 'false');
    if (btnWordInfoChip) btnWordInfoChip.setAttribute('aria-expanded', 'true');
    syncWordInfoPanelFocusable();

    if (!opts.skipFocus && !helperTutorialOpen && wordInfoInputEl) {
      void wordInfoPanelEl.offsetWidth;
      wordInfoInputEl.focus();
    }
  }

  function closeWordInfoPanel(options) {
    const opts = options || {};
    closeWordInfoListbox();
    if (!wordInfoPanelOpen) return;
    wordInfoPanelOpen = false;
    if (wordInfoPanelEl) {
      wordInfoPanelEl.classList.remove('is-open');
      wordInfoPanelEl.setAttribute('aria-hidden', 'true');
    }
    if (btnWordInfoChip) btnWordInfoChip.setAttribute('aria-expanded', 'false');
    syncWordInfoPanelFocusable();

    if (opts.returnFocus && currentScreen === 'game' && btnWordInfoChip) {
      btnWordInfoChip.focus();
    }
  }

  function toggleWordInfoPanel() {
    if (currentScreen !== 'game') return;
    if (wordInfoPanelOpen) {
      closeWordInfoPanel({ returnFocus: true });
    } else {
      openWordInfoPanel();
    }
  }

  function resetWordInfoState() {
    if (wordInfoDebounceTimer !== null) {
      clearTimeout(wordInfoDebounceTimer);
      wordInfoDebounceTimer = null;
    }
    closeWordInfoPanel({ returnFocus: false });
    wordInfoValue = '';
    if (wordInfoInputEl) wordInfoInputEl.value = '';
    renderWordInfoFacts('');
    syncWordInfoPanelFocusable();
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
      questionAreaEl.classList.remove('is-quiet');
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

  function cancelBlockTimers() {
    if (blockEntranceTimer !== null) {
      clearTimeout(blockEntranceTimer);
      blockEntranceTimer = null;
    }
    if (blockSettleTimer !== null) {
      clearTimeout(blockSettleTimer);
      blockSettleTimer = null;
    }
    if (turnSwapTimer !== null) {
      clearTimeout(turnSwapTimer);
      turnSwapTimer = null;
    }
    if (questionLeadEl) questionLeadEl.classList.remove('is-swapping');
    if (questionTextEl) questionTextEl.classList.remove('is-swapping');
  }

  function resetGameBlockEntrance() {
    cancelBlockTimers();
    gameBlockEntered = false;
    hasShownTurnInGame = false;
    gameEnteredAt = performance.now();
    if (gameInfoBlockEl) {
      gameInfoBlockEl.classList.add('is-entering');
      gameInfoBlockEl.classList.remove('is-entered', 'is-settled');
    }
  }

  function triggerGameBlockEntrance(immediate) {
    if (!gameInfoBlockEl || gameBlockEntered) return;
    gameBlockEntered = true;
    const reduced = prefersReducedMotion();
    const run = () => {
      blockEntranceTimer = null;
      gameInfoBlockEl.classList.remove('is-entering');
      gameInfoBlockEl.classList.add('is-entered');
      blockSettleTimer = setTimeout(() => {
        blockSettleTimer = null;
        if (gameInfoBlockEl) gameInfoBlockEl.classList.add('is-settled');
        scheduleHelperTutorialIfNeeded();
      }, reduced ? 120 : 520);
    };
    if (immediate || reduced) {
      run();
      return;
    }
    const elapsed = performance.now() - gameEnteredAt;
    const delay = Math.max(0, 300 - elapsed);
    if (delay === 0) {
      requestAnimationFrame(run);
    } else {
      blockEntranceTimer = setTimeout(run, delay);
    }
  }

  function readTileMetrics() {
    if (!gameInfoBlockEl) return { tileW: 36, tileGap: 6 };
    const cs = getComputedStyle(gameInfoBlockEl);
    const tileW = parseFloat(cs.getPropertyValue('--tile-w')) || 36;
    const tileGap = parseFloat(cs.getPropertyValue('--tile-gap')) || 6;
    return { tileW, tileGap };
  }

  function updateTilePositions(count) {
    const { tileW, tileGap } = readTileMetrics();
    const pitch = tileW + tileGap;
    const totalW = count > 0 ? count * tileW + (count - 1) * tileGap : 0;
    const startX = -totalW / 2;

    for (let i = 0; i < tileSlotEntries.length; i++) {
      const x = i < count ? startX + i * pitch : startX + count * pitch;
      tileSlotEntries[i].el.style.setProperty('--tile-x', `${x.toFixed(2)}px`);
    }

    if (tileEndChipEl) {
      if (count > 0 && !tileEndChipEl.classList.contains('is-empty')) {
        const chipW = tileEndChipEl.offsetWidth || 0;
        const chipX = totalW / 2 - chipW / 2;
        tileEndChipEl.style.setProperty('--chip-x', `${chipX.toFixed(2)}px`);
      } else {
        tileEndChipEl.style.setProperty('--chip-x', '0px');
      }
    }
  }

  function hideTileArea() {
    activeTileCount = 0;
    tileHistoryReady = false;
    lengthLocked = false;
    for (let i = 0; i < tileSlotEntries.length; i++) {
      const entry = tileSlotEntries[i];
      entry.el.classList.add('is-unused');
      entry.el.classList.remove('is-known', 'is-ghost', 'has-lean');
      entry.el.removeAttribute('title');
      entry.isGhost = false;
      entry.known = false;
      entry.letter = '';
      entry.lean = null;
    }
    lengthBadgeEl.textContent = '';
    lengthBadgeEl.classList.add('is-empty');
    lengthBadgeEl.classList.remove('is-lock-pulse');
    if (tileEndChipEl) {
      tileEndChipEl.classList.add('is-empty');
      tileEndChipEl.style.setProperty('--chip-x', '0px');
    }
    if (tileRowSummaryEl) {
      tileRowSummaryEl.textContent = '';
    }
    tileAreaEl.classList.add('is-hidden');
    tileAreaEl.setAttribute('aria-hidden', 'true');
  }

  function resetTileHistory() {
    hideTileArea();
  }

  // ---- Screen switching with ~200 ms fade (instant cut for reduced-motion) ----
  function commitScreenSwap(name, options) {
    const opts = options || {};
    displayedScreen = name;
    for (const [key, el] of Object.entries(SCREENS)) {
      const active = key === name;
      el.classList.toggle('active', active);
      if (!active) el.classList.remove('is-visible');
    }

    const activeScreenEl = SCREENS[name];
    const orbSlot = activeScreenEl ? activeScreenEl.querySelector('[data-orb-slot]') : null;

    if (orbSlot) {
      orb.attachTo(orbSlot);
    } else {
      orb.setVisible(false);
    }

    if (typeof opts.onSwapped === 'function') {
      opts.onSwapped();
    } else if (name === 'menu' && !opts.preserveOrb) {
      stopPreviewSpeak();
      setRingOpen(false);
      setRingVisible(false);
      orb.reset();
    } else if (name === 'game' || name === 'result') {
      setRingVisible(ringSegmentCount > 0);
    }

    if (name === 'game') {
      syncWordInfoRootVisibility(true);
      updateHelperOrbOverlap();
    } else {
      cancelHelperTutorialTimer();
      if (helperTutorialOpen) {
        closeHelperTutorial({ skipPersist: true, returnFocus: false });
      }
      closeWordInfoPanel({ returnFocus: false });
      syncWordInfoRootVisibility(false);
    }

    syncDebugUI();
  }

  function updateMenuSelection(index, opts) {
    const len = menuButtons.length;
    const prev = menuSelectedIndex;
    menuSelectedIndex = ((index % len) + len) % len;
    for (let i = 0; i < len; i++) {
      menuButtons[i].classList.toggle('btn--accent', i === menuSelectedIndex);
    }
    if (opts && opts.playSound && currentScreen === 'menu' && menuSelectedIndex !== prev) {
      audio.unlock();
      audio.play('hover');
    }
  }

  function handleMenuKeydown(event) {
    if (currentScreen !== 'menu') return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isEditableElement(document.activeElement)) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (menuButtons.includes(document.activeElement)) {
        document.activeElement.blur();
      }
      if (menuNavEl) menuNavEl.classList.add('is-kb-nav');
      updateMenuSelection(menuSelectedIndex + 1, { playSound: true });
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (menuButtons.includes(document.activeElement)) {
        document.activeElement.blur();
      }
      if (menuNavEl) menuNavEl.classList.add('is-kb-nav');
      updateMenuSelection(menuSelectedIndex - 1, { playSound: true });
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      const targetBtn = menuButtons[menuSelectedIndex];
      if (targetBtn && !targetBtn.disabled) {
        targetBtn.click();
      }
      return;
    }

    const key = event.key.toLowerCase();
    if (key === 'p') {
      event.preventDefault();
      playShortcutTick();
      updateMenuSelection(0);
      openCategoriesScreen();
    } else if (key === 'r') {
      event.preventDefault();
      playShortcutTick();
      updateMenuSelection(1);
      showScreen('rules');
    } else if (key === 'd') {
      event.preventDefault();
      playShortcutTick();
      updateMenuSelection(2);
      openDictionaryScreen();
    } else if (key === 'q') {
      event.preventDefault();
      playShortcutTick();
      updateMenuSelection(3);
      window.orb.exitApp();
    }
  }

  function attachMenuKeydown() {
    if (menuKeydownAttached) return;
    document.addEventListener('keydown', handleMenuKeydown);
    menuKeydownAttached = true;
  }

  function detachMenuKeydown() {
    if (!menuKeydownAttached) return;
    document.removeEventListener('keydown', handleMenuKeydown);
    menuKeydownAttached = false;
  }

  function updateCategorySelection(index, opts) {
    const len = categoryCards.length;
    if (len === 0) {
      categorySelectedIndex = 0;
      return;
    }
    const prev = categorySelectedIndex;
    categorySelectedIndex = ((index % len) + len) % len;
    for (let i = 0; i < len; i++) {
      categoryCards[i].classList.toggle('is-selected', i === categorySelectedIndex);
    }
    if (opts && opts.playSound && currentScreen === 'categories' && categorySelectedIndex !== prev) {
      audio.unlock();
      audio.play('hover');
    }
  }

  function findVerticalCategoryIndex(currentIdx, dir) {
    if (categoryCards.length <= 1) return currentIdx;
    const rects = categoryCards.map((card) => card.getBoundingClientRect());
    const cur = rects[currentIdx];
    const curCenterX = cur.left + cur.width / 2;

    const rows = [];
    rects.forEach((r, idx) => {
      const cy = r.top + r.height / 2;
      let row = rows.find((g) => Math.abs(g.centerY - cy) < Math.max(r.height, 24) * 0.5);
      if (!row) {
        row = { centerY: cy, items: [] };
        rows.push(row);
      }
      row.items.push({ idx, centerX: r.left + r.width / 2 });
    });
    rows.sort((a, b) => a.centerY - b.centerY);

    if (rows.length <= 1) return currentIdx;

    const curRowIdx = rows.findIndex((row) => row.items.some((item) => item.idx === currentIdx));
    if (curRowIdx === -1) return currentIdx;

    const targetRow = rows[(curRowIdx + dir + rows.length) % rows.length];
    let best = targetRow.items[0];
    let bestDist = Math.abs(best.centerX - curCenterX);
    for (let i = 1; i < targetRow.items.length; i++) {
      const dist = Math.abs(targetRow.items[i].centerX - curCenterX);
      if (dist < bestDist) {
        best = targetRow.items[i];
        bestDist = dist;
      }
    }
    return best.idx;
  }

  function handleCategoryKeydown(event) {
    if (currentScreen !== 'categories') return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isEditableElement(document.activeElement)) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      playShortcutTick();
      backToMenu();
      return;
    }

    if (categoryCards.length === 0) return;

    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      if (categoryCards.includes(document.activeElement)) {
        document.activeElement.blur();
      }
      categoryListEl.classList.add('is-kb-nav');
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      updateCategorySelection(categorySelectedIndex + delta, { playSound: true });
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (categoryCards.includes(document.activeElement)) {
        document.activeElement.blur();
      }
      categoryListEl.classList.add('is-kb-nav');
      const dir = event.key === 'ArrowDown' ? 1 : -1;
      const nextIdx = findVerticalCategoryIndex(categorySelectedIndex, dir);
      updateCategorySelection(nextIdx, { playSound: true });
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      const targetCard = categoryCards[categorySelectedIndex];
      if (targetCard && !targetCard.disabled) {
        targetCard.click();
      }
      return;
    }

    if (/^[0-9]$/.test(event.key)) {
      const idx = event.key === '0' ? 9 : Number(event.key) - 1;
      if (idx < categoryCards.length) {
        event.preventDefault();
        updateCategorySelection(idx);
        categoryCards[idx].click();
      }
    }
  }

  function attachCategoryKeydown() {
    if (categoryKeydownAttached) return;
    document.addEventListener('keydown', handleCategoryKeydown);
    categoryKeydownAttached = true;
  }

  function detachCategoryKeydown() {
    if (!categoryKeydownAttached) return;
    document.removeEventListener('keydown', handleCategoryKeydown);
    categoryKeydownAttached = false;
  }

  function getVisibleResultButtons() {
    if (!resultButtonsVisible) return [];
    return resultActiveButtons.filter(
      (btn) => btn && !btn.disabled && btn.getAttribute('aria-hidden') !== 'true'
    );
  }

  function readResultMetrics() {
    if (!resultBlockEl) return { tileW: 36, tileGap: 6, btnW: 152, btnGap: 10 };
    const cs = getComputedStyle(resultBlockEl);
    return {
      tileW: parseFloat(cs.getPropertyValue('--res-tile-w')) || 36,
      tileGap: parseFloat(cs.getPropertyValue('--res-tile-gap')) || 6,
      btnW: parseFloat(cs.getPropertyValue('--res-btn-w')) || 152,
      btnGap: parseFloat(cs.getPropertyValue('--res-btn-gap')) || 10,
    };
  }

  function positionResultButtons(activeList) {
    const { btnW, btnGap } = readResultMetrics();
    const count = activeList.length;
    const totalW = count > 0 ? count * btnW + (count - 1) * btnGap : 0;
    const startX = -totalW / 2;
    const activeSet = new Set(activeList);

    for (const btn of resultButtons) {
      if (activeSet.has(btn)) {
        const idx = activeList.indexOf(btn);
        const x = startX + idx * (btnW + btnGap);
        btn.style.setProperty('--res-btn-x', `${x.toFixed(2)}px`);
        btn.classList.remove('is-omitted');
      } else {
        btn.style.setProperty('--res-btn-x', `${(-btnW / 2).toFixed(2)}px`);
        btn.classList.add('is-omitted');
      }
    }
  }

  function setResultButtonsInert() {
    resultButtonsVisible = false;
    resultButtonsShownAt = 0;
    for (const btn of resultButtons) {
      btn.classList.remove('is-shown');
      btn.style.transitionDelay = '0ms';
      btn.disabled = true;
      btn.tabIndex = -1;
      btn.setAttribute('aria-hidden', 'true');
    }
  }

  function revealResultButtons(immediate) {
    const reduced = prefersReducedMotion();
    resultButtonsVisible = true;
    resultButtonsShownAt = performance.now();
    resultActiveButtons.forEach((btn, idx) => {
      btn.style.transitionDelay = immediate || reduced ? '0ms' : `${idx * 40}ms`;
      btn.disabled = false;
      btn.tabIndex = 0;
      btn.setAttribute('aria-hidden', 'false');
      btn.classList.add('is-shown');
    });
    resetResultSelectionToDefault();
  }

  function positionResultTiles(count) {
    const { tileW, tileGap } = readResultMetrics();
    const pitch = tileW + tileGap;
    const totalW = count > 0 ? count * tileW + (count - 1) * tileGap : 0;
    const startX = -totalW / 2;
    for (let i = 0; i < resultTilePool.length; i++) {
      const x = i < count ? startX + i * pitch : startX + count * pitch;
      resultTilePool[i].el.style.setProperty('--res-tile-x', `${x.toFixed(2)}px`);
    }
  }

  function ensureResultTilePool(minCount) {
    while (resultTilePool.length < minCount) {
      const parts = createTileCardElement();
      parts.el.classList.add('is-unused', 'no-anim');
      resultWordTilesEl.appendChild(parts.el);
      resultTilePool.push(parts);
    }
  }

  function updateResultSelection(index) {
    const visible = resultActiveButtons;
    if (visible.length === 0) {
      resultSelectedIndex = 0;
      return;
    }
    resultSelectedIndex = ((index % visible.length) + visible.length) % visible.length;
    const activeBtn = visible[resultSelectedIndex];
    for (const btn of resultButtons) {
      btn.classList.toggle('btn--accent', btn === activeBtn);
    }
  }

  function resetResultSelectionToDefault() {
    const playAgainIdx = resultActiveButtons.indexOf(btnPlayAgain);
    updateResultSelection(playAgainIdx >= 0 ? playAgainIdx : 0);
  }

  function handleResultKeydown(event) {
    if (currentScreen !== 'result') return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isEditableElement(document.activeElement)) return;
    if (resultActionInFlight) return;

    if (event.key === 'Escape') {
      if (!resultButtonsVisible) return;
      event.preventDefault();
      btnResultMenu.click();
      return;
    }

    if (resultAnimActive && !resultButtonsVisible) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        completeResultAnimation();
      }
      return;
    }

    if (!resultButtonsVisible) return;
    const visible = getVisibleResultButtons();
    if (visible.length === 0) return;

    const withinGuard = performance.now() - resultButtonsShownAt < RESULT_KEY_GUARD_MS;

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      if (resultButtons.includes(document.activeElement)) {
        document.activeElement.blur();
      }
      resultActionsEl.classList.add('is-kb-nav');
      updateResultSelection(resultSelectedIndex + 1);
      return;
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      if (resultButtons.includes(document.activeElement)) {
        document.activeElement.blur();
      }
      resultActionsEl.classList.add('is-kb-nav');
      updateResultSelection(resultSelectedIndex - 1);
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      if (withinGuard) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      const targetBtn = visible[resultSelectedIndex];
      if (targetBtn && !targetBtn.disabled) {
        targetBtn.click();
      }
      return;
    }

    const key = event.key.toLowerCase();
    if (key === 'p') {
      if (resultActiveButtons.includes(btnPlayAgain) && !btnPlayAgain.disabled) {
        event.preventDefault();
        const idx = visible.indexOf(btnPlayAgain);
        if (idx >= 0) updateResultSelection(idx);
        btnPlayAgain.click();
      }
    } else if (key === 'u') {
      if (resultActiveButtons.includes(btnResultUndo) && !btnResultUndo.disabled) {
        event.preventDefault();
        const idx = visible.indexOf(btnResultUndo);
        if (idx >= 0) updateResultSelection(idx);
        btnResultUndo.click();
      }
    }
  }

  function attachResultKeydown() {
    if (resultKeydownAttached) return;
    document.addEventListener('keydown', handleResultKeydown);
    resultKeydownAttached = true;
  }

  function detachResultKeydown() {
    if (!resultKeydownAttached) return;
    document.removeEventListener('keydown', handleResultKeydown);
    resultKeydownAttached = false;
  }

  function showScreen(name, options) {
    const opts = options || {};
    if (!SCREENS[name]) return;

    if (currentScreen === 'result' && name !== 'result') {
      clearResultTimers();
      resultSkipHintEl.classList.remove('is-shown');
    }

    if (name === 'menu') {
      updateMenuSelection(menuSelectedIndex);
      attachMenuKeydown();
    } else {
      detachMenuKeydown();
      if (menuNavEl) menuNavEl.classList.remove('is-kb-nav');
    }

    if (name === 'categories') {
      categoryListEl.classList.remove('is-kb-nav');
      updateCategorySelection(categorySelectedIndex);
      attachCategoryKeydown();
    } else {
      detachCategoryKeydown();
      categoryListEl.classList.remove('is-kb-nav');
    }

    if (name === 'result') {
      resultActionsEl.classList.remove('is-kb-nav');
      attachResultKeydown();
    } else {
      detachResultKeydown();
      resultActionsEl.classList.remove('is-kb-nav');
    }

    if (screenFadeTimer !== null) {
      clearTimeout(screenFadeTimer);
      screenFadeTimer = null;
    }

    const sameScreen = hasInitializedScreen && displayedScreen === name && SCREENS[name].classList.contains('active');
    currentScreen = name;

    if (sameScreen) {
      SCREENS[name].classList.add('is-visible');
      if (typeof opts.onSwapped === 'function') opts.onSwapped();
      if (name === 'game') {
        syncWordInfoRootVisibility(true);
        updateHelperOrbOverlap();
      }
      return;
    }

    const instant = !hasInitializedScreen || prefersReducedMotion();
    hasInitializedScreen = true;

    if (instant) {
      commitScreenSwap(name, opts);
      SCREENS[name].classList.add('is-visible');
      return;
    }

    const outgoing = SCREENS[displayedScreen];
    if (outgoing) {
      outgoing.classList.remove('is-visible');
    }

    screenFadeTimer = setTimeout(() => {
      screenFadeTimer = null;
      commitScreenSwap(name, opts);
      requestAnimationFrame(() => {
        if (currentScreen === name && SCREENS[name]) {
          SCREENS[name].classList.add('is-visible');
        }
      });
    }, SCREEN_FADE_HALF_MS);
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
      if (currentScreen === 'game' && hasShownTurnInGame) {
        questionLeadEl.classList.add('is-swapping');
        questionTextEl.classList.add('is-swapping');
      }
    } else {
      pauseNextTurn = false;
    }

    window.orb.send(cmd);
  }

  function resetHintsBaseline() {
    hintsBaseline = null;
    hintsBaselineCaptured = false;
  }

  function createHintsBaseline(hints) {
    if (!hasUsableHints(hints)) return null;
    return {
      startMinLength: Math.floor(Number(hints.minLength)),
      startMaxLength: Math.floor(Number(hints.maxLength)),
      startAlways: new Set(
        Array.isArray(hints.alwaysLetters)
          ? hints.alwaysLetters.map((s) => String(s).toUpperCase())
          : []
      ),
      startNever: new Set(
        Array.isArray(hints.neverLetters)
          ? hints.neverLetters.map((s) => String(s).toUpperCase())
          : []
      ),
    };
  }

  function prepareFreshGameView(options) {
    const opts = options || {};
    const applyReset = () => {
      clearResultTimers();
      stopPreviewSpeak();
      resetTileHistory();
      resetHintsBaseline();
      resetWordInfoState();
      sampleGameIndex = -1;
      syncSampleGameUI();
      voice.resetGame();
      gameStartCandidates = null;
      wrongGuessPending = false;
      activeTurnKind = 'question';
      ringSegmentCount = 0;
      ringSegments = [];
      ringGroup.innerHTML = '';
      setRingOpen(false);
      setRingVisible(false);

      gameNoticeEl.textContent = '';
      statusReadoutEl.textContent = '';
      letterStripWrapEl.classList.add('is-hidden');
      letterStripWrapEl.setAttribute('aria-hidden', 'true');
      resetGameBlockEntrance();
      questionAreaEl.classList.add('is-quiet');
      questionLeadEl.textContent = '';
      questionTextEl.textContent = '';

      orb.setFocus(0.08);
      orb.setStrain(0);
      orb.setSpeak(0);
      orb.setState('thinking');
    };

    if (opts.deferReset) {
      showScreen('game', { onSwapped: applyReset });
    } else {
      applyReset();
      showScreen('game');
    }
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
      letterStripWrapEl.classList.add('is-hidden');
      letterStripWrapEl.setAttribute('aria-hidden', 'true');
      letterStripSummaryEl.textContent = '';
      for (const el of letterKeyMap.values()) {
        el.classList.remove('letter-key--always', 'letter-key--never');
      }
      return;
    }

    const rawAlways = Array.isArray(hints.alwaysLetters)
      ? hints.alwaysLetters.map((s) => String(s).toUpperCase())
      : [];
    const rawNever = Array.isArray(hints.neverLetters)
      ? hints.neverLetters.map((s) => String(s).toUpperCase())
      : [];

    const startAlways = hintsBaseline ? hintsBaseline.startAlways : null;
    const startNever = hintsBaseline ? hintsBaseline.startNever : null;

    const learnedAlways = startAlways
      ? rawAlways.filter((ch) => !startAlways.has(ch))
      : rawAlways;
    const learnedNever = startNever
      ? rawNever.filter((ch) => !startNever.has(ch))
      : rawNever;

    const alwaysSet = new Set(learnedAlways);
    const neverSet = new Set(learnedNever);

    for (const [ch, el] of letterKeyMap.entries()) {
      el.classList.toggle('letter-key--always', alwaysSet.has(ch));
      el.classList.toggle('letter-key--never', !alwaysSet.has(ch) && neverSet.has(ch));
    }

    const parts = [];
    if (learnedAlways.length > 0) parts.push(`Known letters: ${learnedAlways.join(', ')}.`);
    if (learnedNever.length > 0) parts.push(`Ruled out: ${learnedNever.join(', ')}.`);
    letterStripSummaryEl.textContent =
      parts.length > 0 ? parts.join(' ') : 'No letters confirmed or ruled out yet.';
    letterStripWrapEl.classList.remove('is-hidden');
    letterStripWrapEl.removeAttribute('aria-hidden');
  }

  // ---- Tile row (solid minLength + fading ghost boxes, optional lean letters, in-place diff animations) ----
  const LEAN_MIN_SHARE = 0.34;
  const LEAN_MAX_SHARE = 0.9;
  const LEAN_NOTE = "AI's current lean, not certain";

  function normalizeTileLetter(val) {
    if (val === null || val === undefined) return '';
    const s = String(val).trim().toUpperCase();
    if (!s || s === '_' || s === '?') return '';
    return s;
  }

  function hasUsableHints(hints) {
    if (!hints || typeof hints !== 'object') return false;
    const minLen = Math.floor(Number(hints.minLength));
    const maxLen = Math.floor(Number(hints.maxLength));
    return Number.isFinite(minLen) && Number.isFinite(maxLen) && minLen > 0 && maxLen >= minLen;
  }

  function computeGhostOpacity(ghostIndex, ghostCount) {
    if (ghostCount <= 1) return 0.5;
    const t = ghostIndex / (ghostCount - 1);
    return 0.5 - t * (0.5 - 0.15);
  }

  function computeLeanOpacity(share) {
    const clamped = Math.max(LEAN_MIN_SHARE, Math.min(LEAN_MAX_SHARE, Number(share) || LEAN_MIN_SHARE));
    const t = (clamped - LEAN_MIN_SHARE) / (LEAN_MAX_SHARE - LEAN_MIN_SHARE);
    return 0.25 + t * (0.7 - 0.25);
  }

  function normalizeLeanEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const letter = normalizeTileLetter(raw.letter);
    const share = Number(raw.share);
    if (!letter || !Number.isFinite(share) || share < LEAN_MIN_SHARE || share >= 1.0) {
      return null;
    }
    return {
      letter,
      share,
      opacity: computeLeanOpacity(share),
    };
  }

  function extractMixedEndSuffix(fromEnd) {
    if (!Array.isArray(fromEnd) || fromEnd.length === 0) return null;
    let firstKnown = -1;
    for (let i = 0; i < fromEnd.length; i++) {
      if (normalizeTileLetter(fromEnd[i]) !== '') {
        firstKnown = i;
        break;
      }
    }
    if (firstKnown < 0) return null;
    const slice = fromEnd.slice(firstKnown);
    const display = slice.map((v) => normalizeTileLetter(v) || '_').join('');
    const isContiguous = slice.every((v) => normalizeTileLetter(v) !== '');
    return { display, slice, isContiguous };
  }

  function describeKnownPositions(letters, isMixed) {
    const parts = [];
    const n = letters.length;

    let prefixEnd = 0;
    while (prefixEnd < n && letters[prefixEnd] !== '') {
      prefixEnd++;
    }

    if (!isMixed && n > 0 && prefixEnd === n) {
      parts.push(`Word is ${letters.join('')}.`);
      return parts;
    }

    if (prefixEnd > 0) {
      parts.push(`Starts with ${letters.slice(0, prefixEnd).join('')}.`);
    }

    let suffixStart = n;
    if (!isMixed) {
      while (suffixStart > prefixEnd && letters[suffixStart - 1] !== '') {
        suffixStart--;
      }
    }

    const interior = [];
    for (let i = prefixEnd; i < suffixStart; i++) {
      if (letters[i] !== '') {
        interior.push(`position ${i + 1} is ${letters[i]}`);
      }
    }
    if (interior.length > 0) {
      const first = interior[0].charAt(0).toUpperCase() + interior[0].slice(1);
      parts.push(`${[first, ...interior.slice(1)].join(', ')}.`);
    }

    if (!isMixed && suffixStart < n) {
      parts.push(`Ends with ${letters.slice(suffixStart).join('')}.`);
    }

    return parts;
  }

  function buildTileRowSummary({
    minLen,
    maxLen,
    minLearned,
    maxLearned,
    hasBaseline,
    solidLetters,
    endSuffix,
    leanItems,
  }) {
    const parts = [];
    const isMixed = minLen < maxLen;

    if (!isMixed) {
      parts.push(`Length ${minLen} ${minLen === 1 ? 'letter' : 'letters'}.`);
    } else if (!hasBaseline || (minLearned && maxLearned)) {
      parts.push(`Length ${minLen} to ${maxLen} letters.`);
    } else if (minLearned) {
      parts.push(`At least ${minLen} letters.`);
    } else if (maxLearned) {
      parts.push(`At most ${maxLen} letters.`);
    }

    parts.push(...describeKnownPositions(solidLetters, isMixed));

    if (isMixed && endSuffix) {
      if (endSuffix.isContiguous) {
        parts.push(`Ends with ${endSuffix.display}.`);
      } else {
        const spoken = endSuffix.slice.map((v) => normalizeTileLetter(v) || 'blank').join(' ');
        parts.push(`Ends with ${spoken}.`);
      }
    }

    if (Array.isArray(leanItems) && leanItems.length > 0) {
      const leanDesc = leanItems.map((item) => `position ${item.index + 1} ${item.letter}`).join(', ');
      parts.push(`${LEAN_NOTE}: ${leanDesc}.`);
    }

    if (parts.length === 0) {
      return 'No letters or length learned yet.';
    }

    return parts.join(' ');
  }

  function createTileCardElement() {
    const el = document.createElement('div');
    el.className = 'tile-card';

    const inner = document.createElement('div');
    inner.className = 'tile-inner';

    const unknownFace = document.createElement('div');
    unknownFace.className = 'tile-face tile-face--unknown';

    const placeholderSpan = document.createElement('span');
    placeholderSpan.className = 'tile-placeholder';
    placeholderSpan.textContent = '_';

    const leanSpan = document.createElement('span');
    leanSpan.className = 'tile-lean';
    leanSpan.textContent = '';

    unknownFace.appendChild(placeholderSpan);
    unknownFace.appendChild(leanSpan);

    const knownFace = document.createElement('div');
    knownFace.className = 'tile-face tile-face--known';
    knownFace.textContent = '';

    inner.appendChild(unknownFace);
    inner.appendChild(knownFace);
    el.appendChild(inner);

    return { el, inner, unknownFace, placeholderSpan, leanSpan, knownFace };
  }

  if (lengthBadgeEl) {
    lengthBadgeEl.addEventListener('animationend', () => {
      lengthBadgeEl.classList.remove('is-lock-pulse');
    });
  }

  function renderTileRow(pattern, hints) {
    const useHints = hasUsableHints(hints);
    const hasPattern = typeof pattern === 'string' && pattern.trim() !== '';

    if (!useHints && !hasPattern) {
      hideTileArea();
      return;
    }

    let nextSpecs = [];
    let badgeText = '';
    let isLocked = false;
    let endSuffix = null;
    let summaryText = '';

    if (useHints) {
      const minLen = Math.floor(Number(hints.minLength));
      const maxLen = Math.floor(Number(hints.maxLength));
      const isMixed = maxLen > minLen;
      isLocked = !isMixed;

      const hasBaseline = Boolean(hintsBaseline);
      const minLearned = hasBaseline ? minLen > hintsBaseline.startMinLength : true;
      const maxLearned = hasBaseline ? maxLen < hintsBaseline.startMaxLength : true;

      const fromStart = Array.isArray(hints.fromStart) ? hints.fromStart : [];
      const fromEnd = Array.isArray(hints.fromEnd) ? hints.fromEnd : [];
      const rawLean = Array.isArray(hints.lean) ? hints.lean : [];
      const patternTokens = hasPattern ? pattern.trim().split(/\s+/) : [];

      const solidLetters = new Array(maxLen).fill('');
      for (let i = 0; i < minLen && i < fromStart.length; i++) {
        const ch = normalizeTileLetter(fromStart[i]);
        if (ch) solidLetters[i] = ch;
      }

      if (!isMixed) {
        const endLen = fromEnd.length;
        for (let j = 0; j < endLen; j++) {
          const slotIdx = minLen - endLen + j;
          if (slotIdx >= 0 && slotIdx < minLen && !solidLetters[slotIdx]) {
            const ch = normalizeTileLetter(fromEnd[j]);
            if (ch) solidLetters[slotIdx] = ch;
          }
        }
      }

      for (let i = 0; i < patternTokens.length && i < maxLen; i++) {
        if (!solidLetters[i]) {
          const ch = normalizeTileLetter(patternTokens[i]);
          if (ch) solidLetters[i] = ch;
        }
      }

      const slotIsSolid = new Array(maxLen);
      let ghostCount = 0;
      for (let i = 0; i < maxLen; i++) {
        const hasKnownLetter = solidLetters[i] !== '';
        const solid = hasBaseline
          ? isLocked || (i < minLen && minLearned) || hasKnownLetter
          : i < minLen || hasKnownLetter;
        slotIsSolid[i] = solid;
        if (!solid) ghostCount++;
      }

      const leanItems = [];
      let ghostIndex = 0;
      for (let i = 0; i < maxLen; i++) {
        const known = solidLetters[i] !== '';
        const lean = known ? null : normalizeLeanEntry(rawLean[i]);
        if (lean) leanItems.push({ index: i, letter: lean.letter });
        const isGhost = !slotIsSolid[i];
        const ghostOpacity = isGhost ? computeGhostOpacity(ghostIndex++, ghostCount) : null;
        nextSpecs.push({
          isGhost,
          known,
          letter: solidLetters[i],
          ghostOpacity,
          lean,
        });
      }

      if (isLocked) {
        badgeText = `${minLen} ${minLen === 1 ? 'letter' : 'letters'}`;
      } else if (!hasBaseline || (minLearned && maxLearned)) {
        badgeText = `${minLen}-${maxLen} letters`;
      } else if (minLearned) {
        badgeText = `${minLen}+ letters`;
      } else if (maxLearned) {
        badgeText = `up to ${maxLen} letters`;
      } else {
        badgeText = '';
      }

      endSuffix = isMixed ? extractMixedEndSuffix(fromEnd) : null;
      summaryText = buildTileRowSummary({
        minLen,
        maxLen,
        minLearned,
        maxLearned,
        hasBaseline,
        solidLetters: solidLetters.slice(0, minLen),
        endSuffix,
        leanItems,
      });
    } else {
      const tokens = pattern.trim().split(/\s+/);
      const solidLetters = tokens.map((tok) => normalizeTileLetter(tok));
      nextSpecs = solidLetters.map((ch) => ({
        isGhost: false,
        known: ch !== '',
        letter: ch,
        ghostOpacity: null,
        lean: null,
      }));
      badgeText = '';
      isLocked = false;
      endSuffix = null;
      summaryText = buildTileRowSummary({
        minLen: tokens.length,
        maxLen: tokens.length,
        minLearned: true,
        maxLearned: true,
        hasBaseline: false,
        solidLetters,
        endSuffix: null,
        leanItems: [],
      });
    }

    const reduced = prefersReducedMotion();
    const shouldPulseLock = isLocked && !lengthLocked && !reduced;
    lengthLocked = isLocked;

    if (badgeText) {
      lengthBadgeEl.textContent = badgeText;
      lengthBadgeEl.classList.remove('is-empty');
      if (shouldPulseLock) {
        lengthBadgeEl.classList.remove('is-lock-pulse');
        void lengthBadgeEl.offsetWidth;
        lengthBadgeEl.classList.add('is-lock-pulse');
      } else if (!isLocked) {
        lengthBadgeEl.classList.remove('is-lock-pulse');
      }
    } else {
      lengthBadgeEl.textContent = '';
      lengthBadgeEl.classList.add('is-empty');
      lengthBadgeEl.classList.remove('is-lock-pulse');
    }

    if (tileEndChipEl) {
      if (endSuffix) {
        let labelSpan = tileEndChipEl.querySelector('.tile-end-chip__label');
        let lettersSpan = tileEndChipEl.querySelector('.tile-end-chip__letters');
        if (!labelSpan || !lettersSpan) {
          tileEndChipEl.textContent = '';
          labelSpan = document.createElement('span');
          labelSpan.className = 'tile-end-chip__label';
          labelSpan.textContent = 'ends ...';
          lettersSpan = document.createElement('span');
          lettersSpan.className = 'tile-end-chip__letters';
          tileEndChipEl.appendChild(labelSpan);
          tileEndChipEl.appendChild(lettersSpan);
        }
        lettersSpan.textContent = endSuffix.display;
        tileEndChipEl.classList.remove('is-empty');
      } else {
        tileEndChipEl.classList.add('is-empty');
      }
    }

    if (tileRowSummaryEl) {
      tileRowSummaryEl.textContent = summaryText;
    }

    tileAreaEl.classList.remove('is-hidden');
    tileAreaEl.removeAttribute('aria-hidden');

    const allowAnim = tileHistoryReady;
    const nextCount = nextSpecs.length;
    activeTileCount = nextCount;

    // Grow persistent DOM pool without ever removing or rebuilding existing nodes
    while (tileSlotEntries.length < nextCount) {
      const parts = createTileCardElement();
      parts.el.classList.add('no-anim', 'is-unused');
      tileRowEl.appendChild(parts.el);
      tileSlotEntries.push({
        ...parts,
        isGhost: false,
        known: false,
        letter: '',
        ghostOpacity: null,
        lean: null,
      });
    }

    // Update all pooled slots in place (unused slots hide with opacity/visibility/transform only)
    const reflipEntries = [];
    const revealingEntries = [];
    for (let i = 0; i < tileSlotEntries.length; i++) {
      const entry = tileSlotEntries[i];
      const { el, leanSpan, knownFace } = entry;

      if (i >= nextCount) {
        if (!el.classList.contains('is-unused')) {
          el.classList.add('is-unused');
        }
        el.classList.remove('is-known', 'has-lean');
        el.removeAttribute('title');
        entry.known = false;
        entry.letter = '';
        entry.lean = null;
        continue;
      }

      const next = nextSpecs[i];
      const wasUnused = el.classList.contains('is-unused');

      if (next.isGhost) {
        el.style.setProperty('--ghost-opacity', next.ghostOpacity.toFixed(3));
        if (!entry.isGhost) el.classList.add('is-ghost');
      } else if (entry.isGhost) {
        el.classList.remove('is-ghost');
        el.style.removeProperty('--ghost-opacity');
      }

      if (next.known) {
        el.removeAttribute('title');
        if (!entry.known || wasUnused) {
          knownFace.textContent = next.letter;
          el.classList.add('is-known');
        } else if (entry.letter !== next.letter) {
          knownFace.textContent = next.letter;
          if (allowAnim && !reduced) {
            el.classList.add('no-anim');
            el.classList.remove('is-known');
            reflipEntries.push(el);
          }
        }
        el.classList.remove('has-lean');
      } else {
        if (entry.known) el.classList.remove('is-known');
        if (next.lean) {
          leanSpan.textContent = next.lean.letter;
          el.style.setProperty('--lean-opacity', next.lean.opacity.toFixed(3));
          el.classList.add('has-lean');
          el.setAttribute('title', LEAN_NOTE);
        } else {
          el.classList.remove('has-lean');
          el.removeAttribute('title');
        }
      }

      if (wasUnused) {
        if (allowAnim) {
          el.classList.remove('no-anim');
        }
        revealingEntries.push(el);
      }

      entry.isGhost = next.isGhost;
      entry.known = next.known;
      entry.letter = next.letter;
      entry.ghostOpacity = next.ghostOpacity;
      entry.lean = next.lean;
    }

    updateTilePositions(nextCount);

    if (revealingEntries.length > 0 || reflipEntries.length > 0) {
      void tileRowEl.offsetWidth;
      for (const el of revealingEntries) {
        el.classList.remove('is-unused');
        if (!allowAnim) {
          el.classList.remove('no-anim');
        }
      }
      for (const el of reflipEntries) {
        el.classList.remove('no-anim');
        el.classList.add('is-known');
      }
    }

    tileHistoryReady = true;
  }

  // ---- Categories & Dictionary (display-only) ----
  const CATEGORY_EMOJIS = {
    'fruits': '🍎',
    'countries': '🌍',
    'animals': '🐮',
    'food & drinks': '🍕',
    'jobs': '💼',
    'sports': '⚽',
    'vegetables': '🥦',
    'tech brands': '💻',
    'vehicle brands': '🚗',
    'apps & websites': '📱',
  };

  function formatCategoryLabel(name) {
    const emoji = CATEGORY_EMOJIS[String(name || '').trim().toLowerCase()];
    return emoji ? `${emoji} ${name}` : name;
  }

  function renderCategories(items) {
    categoryListEl.innerHTML = '';
    categoryListEl.classList.remove('is-kb-nav');
    categoryCards = [];
    if (!Array.isArray(items) || items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'panel-body';
      empty.textContent = 'No categories were returned by the engine.';
      categoryListEl.appendChild(empty);
      return;
    }

    items.forEach((item, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'category-card';

      const topRow = document.createElement('div');
      topRow.className = 'category-card__top';

      if (idx < 10) {
        const keySpan = document.createElement('span');
        keySpan.className = 'category-card__key';
        keySpan.textContent = idx === 9 ? '0' : String(idx + 1);
        topRow.appendChild(keySpan);
      }

      const body = document.createElement('div');
      body.className = 'category-card__body';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'category-card__name';
      nameSpan.textContent = formatCategoryLabel(item.name);

      const countSpan = document.createElement('span');
      countSpan.className = 'category-card__count';
      countSpan.textContent = `${item.wordCount} words`;

      body.appendChild(nameSpan);
      body.appendChild(countSpan);

      card.appendChild(topRow);
      card.appendChild(body);

      const syncHover = () => {
        categoryListEl.classList.remove('is-kb-nav');
        if (categorySelectedIndex !== idx) {
          updateCategorySelection(idx, { playSound: true });
        }
      };
      card.addEventListener('mouseenter', syncHover);
      card.addEventListener('mousemove', syncHover);
      card.addEventListener('focus', () => {
        updateCategorySelection(idx, { playSound: true });
      });

      card.addEventListener('click', () => {
        if (waitingForEngine) return;
        updateCategorySelection(idx);
        currentCategory = item.name;
        prepareFreshGameView();
        sendCommand({ cmd: 'start', category: item.name }, { withThinking: true });
        if (!dictWordsCache.has(item.name)) {
          window.orb.send({ cmd: 'list_words', category: item.name });
        }
      });

      categoryCards.push(card);
      categoryListEl.appendChild(card);
    });

    categorySelectedIndex = 0;
    updateCategorySelection(0);
  }

  function renderDictionaryTabs(categories) {
    dictTabsEl.innerHTML = '';
    if (!Array.isArray(categories)) return;

    for (const item of categories) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.role = 'tab';
      tab.className = 'dict-tab';
      tab.dataset.category = item.name;
      tab.textContent = formatCategoryLabel(item.name);
      const isActive = item.name === dictActiveCategory;
      tab.classList.toggle('is-active', isActive);
      tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
      tab.addEventListener('click', () => {
        selectDictionaryCategory(item.name);
      });
      dictTabsEl.appendChild(tab);
    }
  }

  function renderDictionaryWords() {
    dictListEl.innerHTML = '';
    const rawQuery = dictSearchEl.value;
    if (dictSearchClearEl) {
      dictSearchClearEl.hidden = rawQuery.length === 0;
    }

    if (!dictActiveCategory || !dictWordsCache.has(dictActiveCategory)) {
      dictCountEl.textContent = '';
      const loading = document.createElement('span');
      loading.className = 'dict-empty';
      loading.textContent = '// LOADING WORDS...';
      dictListEl.appendChild(loading);
      return;
    }

    const words = dictWordsCache.get(dictActiveCategory) || [];
    const query = rawQuery.trim().toLowerCase();
    const filtered = query ? words.filter((w) => w.toLowerCase().includes(query)) : words;

    dictCountEl.innerHTML = '';
    dictCountEl.append('// ');
    const countNum = document.createElement('span');
    countNum.className = 'dict-count__num';
    countNum.textContent = String(filtered.length);
    dictCountEl.appendChild(countNum);
    dictCountEl.append(query ? ` / ${words.length} MATCHING` : ' ENTRIES');

    if (filtered.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'dict-empty';
      empty.textContent = '// NO MATCHING WORDS FOUND';
      dictListEl.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    for (const word of filtered) {
      const item = document.createElement('span');
      item.className = 'dict-word';
      item.textContent = word;
      frag.appendChild(item);
    }
    dictListEl.appendChild(frag);
    dictListEl.scrollTop = 0;
  }

  function selectDictionaryCategory(catName) {
    dictActiveCategory = catName;
    for (const tab of dictTabsEl.querySelectorAll('.dict-tab')) {
      const active = tab.dataset.category === catName;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    }

    if (dictWordsCache.has(catName)) {
      renderDictionaryWords();
    } else {
      renderDictionaryWords();
      window.orb.send({ cmd: 'list_words', category: catName });
    }
  }

  function openDictionaryScreen() {
    dictSearchEl.value = '';
    showScreen('dictionary');

    if (Array.isArray(cachedCategories) && cachedCategories.length > 0) {
      const initial = dictActiveCategory || cachedCategories[0].name;
      renderDictionaryTabs(cachedCategories);
      selectDictionaryCategory(initial);
    } else {
      pendingCategoryTarget = 'dictionary';
      dictCountEl.textContent = '';
      dictTabsEl.innerHTML = '';
      dictListEl.innerHTML = '<span class="dict-empty">Loading categories...</span>';
      window.orb.send({ cmd: 'list_categories' });
    }
  }

  function openCategoriesScreen() {
    if (Array.isArray(cachedCategories) && cachedCategories.length > 0) {
      renderCategories(cachedCategories);
      showScreen('categories');
      return;
    }
    pendingCategoryTarget = 'categories';
    categoryListEl.innerHTML = '<p class="panel-body">Loading categories...</p>';
    showScreen('categories');
    sendCommand({ cmd: 'list_categories' });
  }

  // ---- Typewriter with gentle simulated speak envelope & clean aria-live ----
  function startTypewriter(text, turnKind) {
    cancelTypewriter();
    stopPreviewSpeak();
    const full = String(text || '');
    typewriterFullText = full;
    questionAreaEl.classList.remove('is-quiet');

    if (!full || prefersReducedMotion()) {
      questionTextEl.textContent = full;
      orb.setSpeak(0);
      if (turnKind !== 'guess') {
        orb.setState('waiting');
      }
      syncDebugUI();
      return;
    }

    // Complete text once for screen readers inside the aria-live region;
    // visual typewriter spans are aria-hidden to avoid character-by-character stuttering.
    const srSpan = document.createElement('span');
    srSpan.className = 'sr-only';
    srSpan.textContent = full;

    const revealedSpan = document.createElement('span');
    revealedSpan.className = 'tw-revealed';
    revealedSpan.setAttribute('aria-hidden', 'true');

    const pendingSpan = document.createElement('span');
    pendingSpan.className = 'tw-pending';
    pendingSpan.setAttribute('aria-hidden', 'true');

    let index = 0;
    revealedSpan.textContent = '';
    pendingSpan.textContent = full;

    questionTextEl.textContent = '';
    questionTextEl.appendChild(srSpan);
    questionTextEl.appendChild(revealedSpan);
    questionTextEl.appendChild(pendingSpan);

    const startMs = performance.now();
    const stepMs = Math.min(26, Math.max(12, Math.floor(720 / full.length)));
    const hasQuestionOverride =
      typeof audio.getOverrides === 'function' &&
      audio.getOverrides().loadedSfx.includes('question');
    let lastPipAt = 0;
    let pipStep = 0;

    if (turnKind === 'question' && hasQuestionOverride) {
      audio.play('question');
    }

    typewriterTimer = setInterval(() => {
      index += 1;
      if (index >= full.length) {
        finishTypewriter();
        return;
      }

      revealedSpan.textContent = full.slice(0, index);
      pendingSpan.textContent = full.slice(index);

      const ch = full[index - 1] || ' ';
      const isPauseChar = /[\s,.;:?!]/.test(ch);
      const nowMs = performance.now();
      const t = (nowMs - startMs) / 1000;
      const wave = 0.40 + 0.22 * Math.sin(t * 13.0) + 0.14 * Math.sin(t * 21.5 + 0.8);
      orb.setSpeak(isPauseChar ? wave * 0.2 : Math.max(0.12, Math.min(0.78, wave)));

      if (turnKind === 'question' && !hasQuestionOverride && !isPauseChar && nowMs - lastPipAt >= 52) {
        lastPipAt = nowMs;
        audio.play('question', pipStep++);
      }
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

    if (!hintsBaselineCaptured) {
      hintsBaselineCaptured = true;
      hintsBaseline = createHintsBaseline(msg.hints);
    }

    const focus = deriveFocus(msg.candidatesLeft, gameStartCandidates);
    const strain = deriveStrain(msg.attemptsLeft);

    const leadLine = voice.getTurnLead({
      kind: activeTurnKind,
      focus,
      afterWrongGuess: wrongGuessPending,
    });
    wrongGuessPending = false;

    setRingOpen(false);
    renderAttemptRing(msg.attemptsLeft, msg.maxAttempts);
    renderStatusLine(msg.candidatesLeft, msg.attemptsLeft, msg.maxAttempts);

    orb.setFocus(focus);
    orb.setStrain(strain);
    orb.setState(activeTurnKind === 'guess' ? 'guessing' : 'asking');

    if (activeTurnKind === 'guess') {
      audio.play('guess');
    }

    renderTileRow(msg.pattern, msg.hints);
    renderLetterStrip(msg.hints);

    const isFirstTurn = !hasShownTurnInGame;
    hasShownTurnInGame = true;
    showScreen('game');

    if (isFirstTurn) {
      questionLeadEl.textContent = leadLine;
      questionLeadEl.classList.remove('is-swapping');
      questionTextEl.classList.remove('is-swapping');
      triggerGameBlockEntrance(false);
      startTypewriter(msg.text || '', activeTurnKind);
    } else {
      triggerGameBlockEntrance(true);
      if (turnSwapTimer !== null) {
        clearTimeout(turnSwapTimer);
        turnSwapTimer = null;
      }
      const reduced = prefersReducedMotion();
      questionLeadEl.classList.add('is-swapping');
      questionTextEl.classList.add('is-swapping');
      turnSwapTimer = setTimeout(() => {
        turnSwapTimer = null;
        questionLeadEl.textContent = leadLine;
        questionLeadEl.classList.remove('is-swapping');
        questionTextEl.classList.remove('is-swapping');
        startTypewriter(msg.text || '', activeTurnKind);
      }, reduced ? 100 : 120);
    }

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

  // ---- Result screen & orb end behaviours (fixed reserved layout, no pop-in, deferred reset) ----
  function completeResultAnimation() {
    if (!resultAnimActive && resultButtonsVisible) return;

    clearResultTimers();
    resultPrefixEl.classList.add('is-shown');
    resultHeadingEl.classList.add('is-shown');
    resultDetailEl.classList.add('is-shown');
    resultSkipHintEl.classList.remove('is-shown');

    if (resultAnimKind === 'won' && resultTileCount > 0) {
      resultWordTilesEl.classList.add('is-shown');
      for (let i = 0; i < resultTileCount; i++) {
        resultTilePool[i].el.classList.add('is-known');
      }
    }

    revealResultButtons(true);
    syncDebugUI();
  }

  function prepareResultTiles(word) {
    const cleanWord = String(word || '').trim().toUpperCase();
    resultTileCount = cleanWord.length;
    ensureResultTilePool(cleanWord.length);

    if (cleanWord.length > 0) {
      resultWordTilesEl.setAttribute('aria-label', `Secret word: ${cleanWord}`);
    } else {
      resultWordTilesEl.setAttribute('aria-label', 'Revealed word');
    }

    for (let i = 0; i < resultTilePool.length; i++) {
      const { el, knownFace } = resultTilePool[i];
      el.classList.add('no-anim');
      el.classList.remove('is-known');
      if (i < cleanWord.length) {
        knownFace.textContent = cleanWord[i];
        el.classList.remove('is-unused');
      } else {
        knownFace.textContent = '';
        el.classList.add('is-unused');
      }
    }

    positionResultTiles(cleanWord.length);
    void resultWordTilesEl.offsetWidth;
    for (let i = 0; i < cleanWord.length; i++) {
      resultTilePool[i].el.classList.remove('no-anim');
    }
  }

  function renderResult(msg) {
    cancelPendingReveal();
    cancelTypewriter();
    cancelBlockTimers();
    cancelHelperTutorialTimer();
    if (helperTutorialOpen) {
      closeHelperTutorial({ skipPersist: true, returnFocus: false });
    }
    clearResultTimers();
    stopPreviewSpeak();
    setWaiting(false);
    const kind = msg.result === 'won' || msg.result === 'lost' || msg.result === 'no_word_fits'
      ? msg.result
      : 'finished';
    if (kind === 'no_word_fits') {
      closeWordInfoPanel({ returnFocus: false });
    } else {
      resetWordInfoState();
    }
    resultActionInFlight = false;
    resultAnimKind = kind;
    resultAnimActive = true;

    // Decide final button set on entry (never changes afterwards)
    if (kind === 'no_word_fits') {
      resultActiveButtons = [btnResultUndo, btnPlayAgain, btnResultMenu];
    } else {
      resultActiveButtons = currentCategory ? [btnPlayAgain, btnResultMenu] : [btnResultMenu];
    }
    resultActionsEl.dataset.buttonCount = String(resultActiveButtons.length);
    positionResultButtons(resultActiveButtons);
    setResultButtonsInert();

    // Reset visibility classes (never hidden / display:none / DOM rebuild)
    resultPrefixEl.classList.remove('is-shown');
    resultHeadingEl.classList.remove('is-shown');
    resultWordTilesEl.classList.remove('is-shown');
    resultDetailEl.classList.remove('is-shown');
    resultSkipHintEl.classList.remove('is-shown');

    if (document.activeElement && resultButtons.includes(document.activeElement)) {
      document.activeElement.blur();
    }

    SCREENS.result.dataset.outcome = kind;

    if (kind === 'won') {
      resultPrefixEl.textContent = '// TARGET ACQUIRED';
      resultHeadingEl.textContent = voice.getWinLine();
      resultDetailEl.textContent = `${msg.attemptsUsed} of ${msg.maxAttempts} attempts`;
      prepareResultTiles(msg.word);
      setRingOpen(false);
      orb.setState('win');
      audio.play('win');
    } else if (kind === 'lost') {
      resultPrefixEl.textContent = '// ATTEMPTS DEPLETED';
      if (typeof msg.maxAttempts === 'number') {
        renderAttemptRing(0, msg.maxAttempts);
      }
      resultHeadingEl.textContent = voice.getLoseLine();
      resultDetailEl.textContent = `${msg.attemptsUsed} of ${msg.maxAttempts} attempts used`;
      prepareResultTiles('');
      setRingOpen(true);
      orb.setStrain(1);
      orb.setState('lose');
      audio.play('lose');
    } else if (kind === 'no_word_fits') {
      resultPrefixEl.textContent = '// SIGNAL LOST';
      resultHeadingEl.textContent = voice.getNoWordFitsLine();
      resultDetailEl.textContent = 'Check your last answer';
      prepareResultTiles('');
      setRingOpen(false);
      orb.setState('inconsistent');
    } else {
      resultPrefixEl.textContent = '// SESSION COMPLETE';
      resultHeadingEl.textContent = 'Game over';
      resultDetailEl.textContent = '';
      prepareResultTiles('');
    }

    showScreen('result');

    const reduced = prefersReducedMotion();
    if (reduced) {
      scheduleResultTimer(() => {
        resultPrefixEl.classList.add('is-shown');
        resultHeadingEl.classList.add('is-shown');
      }, 60);
      scheduleResultTimer(() => {
        resultDetailEl.classList.add('is-shown');
        if (kind === 'won' && resultTileCount > 0) {
          resultWordTilesEl.classList.add('is-shown');
          for (let i = 0; i < resultTileCount; i++) {
            resultTilePool[i].el.classList.add('is-known');
          }
        }
      }, 120);
      scheduleResultTimer(() => {
        revealResultButtons(true);
        resultAnimActive = false;
        syncDebugUI();
      }, 180);
      syncDebugUI();
      return;
    }

    // Standard sequence:
    // t=0: orb animation already running (carried over seamlessly)
    // t=150ms: heading & prefix fade in
    // t=350ms: sub-caption & (on win) word tiles reveal with staggered flips
    // t=700ms: buttons fade up together (40ms stagger between buttons)
    scheduleResultTimer(() => {
      resultPrefixEl.classList.add('is-shown');
      resultHeadingEl.classList.add('is-shown');
      resultSkipHintEl.classList.add('is-shown');
    }, 150);

    scheduleResultTimer(() => {
      resultDetailEl.classList.add('is-shown');
      if (kind === 'won' && resultTileCount > 0) {
        resultWordTilesEl.classList.add('is-shown');
        const staggerMs = 95;
        for (let i = 0; i < resultTileCount; i++) {
          const card = resultTilePool[i].el;
          scheduleResultTimer(() => {
            card.classList.add('is-known');
            audio.play('flip', i);
          }, i * staggerMs);
        }
      }
    }, 350);

    scheduleResultTimer(() => {
      resultSkipHintEl.classList.remove('is-shown');
      revealResultButtons(false);
      resultAnimActive = false;
      syncDebugUI();
    }, 700);

    syncDebugUI();
  }

  function showEngineError(info) {
    cancelPendingReveal();
    cancelTypewriter();
    cancelHelperTutorialTimer();
    if (helperTutorialOpen) {
      closeHelperTutorial({ skipPersist: true, returnFocus: false });
    }
    clearResultTimers();
    stopPreviewSpeak();
    setWaiting(false);
    resetWordInfoState();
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
      cachedCategories = Array.isArray(msg.items) ? msg.items : [];
      if (pendingCategoryTarget === 'dictionary' && currentScreen === 'dictionary') {
        renderDictionaryTabs(cachedCategories);
        if (cachedCategories.length > 0) {
          selectDictionaryCategory(dictActiveCategory || cachedCategories[0].name);
        } else {
          dictListEl.innerHTML = '<span class="dict-empty">No categories available.</span>';
        }
      } else {
        renderCategories(cachedCategories);
        showScreen('categories');
      }
    } else if (msg.type === 'words') {
      const cat = String(msg.category || '');
      const items = Array.isArray(msg.items) ? msg.items.map(String) : [];
      if (cat) {
        dictWordsCache.set(cat, items);
        if (currentScreen === 'dictionary' && dictActiveCategory === cat) {
          renderDictionaryWords();
        }
        if (currentScreen === 'game' && currentCategory && currentCategory.toLowerCase() === cat.toLowerCase()) {
          if (wordInfoInputEl && wordInfoInputEl.value.trim() !== '') {
            if (wordInfoPanelOpen) updateWordInfoAutocomplete();
            renderWordInfoFacts(wordInfoInputEl.value);
          }
        }
      }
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
    resetWordInfoState();
    cachedCategories = null;
    dictWordsCache.clear();
    if (currentScreen === 'error') {
      showScreen('menu');
    }
  });

  // Clicking question area finishes typewriter
  questionAreaEl.addEventListener('click', finishTypewriter);

  // Clicking anywhere on Result screen during animation skips ahead
  SCREENS.result.addEventListener('click', () => {
    if (resultAnimActive && !resultButtonsVisible) {
      completeResultAnimation();
    }
  });

  // Menu actions
  btnPlay.addEventListener('click', openCategoriesScreen);
  btnRules.addEventListener('click', () => showScreen('rules'));
  btnDictionary.addEventListener('click', openDictionaryScreen);
  btnExit.addEventListener('click', () => window.orb.exitApp());

  // Sync mouse hover and DOM focus with keyboard menu selection
  menuButtons.forEach((btn, idx) => {
    const syncHover = () => {
      if (menuNavEl) menuNavEl.classList.remove('is-kb-nav');
      if (menuSelectedIndex !== idx) {
        updateMenuSelection(idx, { playSound: true });
      }
    };
    btn.addEventListener('mouseenter', syncHover);
    btn.addEventListener('mousemove', syncHover);
    btn.addEventListener('focus', () => {
      updateMenuSelection(idx, { playSound: true });
    });
  });

  window.addEventListener('beforeunload', () => {
    detachMenuKeydown();
    detachCategoryKeydown();
    detachResultKeydown();
  });

  // Dictionary filter input
  dictSearchEl.addEventListener('input', renderDictionaryWords);
  if (dictSearchClearEl) {
    dictSearchClearEl.addEventListener('click', () => {
      dictSearchEl.value = '';
      renderDictionaryWords();
      dictSearchEl.focus();
    });
  }

  // Navigation buttons
  btnCategoriesBack.addEventListener('click', () => {
    cancelPendingReveal();
    setWaiting(false);
    showScreen('menu');
  });
  btnDictionaryBack.addEventListener('click', () => showScreen('menu'));
  btnRulesBack.addEventListener('click', () => showScreen('menu'));

  // Game actions
  function answerYes(event) {
    if (currentScreen !== 'game' || waitingForEngine) return;
    gameNoticeEl.textContent = '';
    wrongGuessPending = false;
    if (!event || event.type !== 'click') {
      audio.play('tick', 'yes');
    }
    sendCommand({ cmd: 'answer', value: true }, { withThinking: true });
  }

  function answerNo(event) {
    if (currentScreen !== 'game' || waitingForEngine) return;
    gameNoticeEl.textContent = '';
    wrongGuessPending = activeTurnKind === 'guess';
    if (!event || event.type !== 'click') {
      audio.play('tick', 'no');
    }
    sendCommand({ cmd: 'answer', value: false }, { withThinking: true });
  }

  function doUndo(event) {
    if (currentScreen !== 'game' || waitingForEngine) return;
    gameNoticeEl.textContent = '';
    wrongGuessPending = false;
    if (!event || event.type !== 'click') {
      audio.play('tick');
    }
    sendCommand({ cmd: 'undo' });
  }

  // Global UI button tick: plays immediately on pointerdown (no release delay),
  // and on click for keyboard/programmatic activations without double-playing.
  let lastPointerTickBtn = null;
  let lastPointerTickAt = 0;

  function getButtonTickVariant(btn) {
    if (btn === btnYes) return 'yes';
    if (btn === btnNo) return 'no';
    return undefined;
  }

  function playShortcutTick(variant) {
    audio.unlock();
    audio.play('tick', variant);
  }

  function getTickableButton(target) {
    const btn = target && target.closest ? target.closest('button') : null;
    if (!btn || btn.disabled || btn.getAttribute('aria-disabled') === 'true') return null;
    if (btn.hasAttribute('data-sound')) return null;
    if (btn === btnYes || btn === btnNo || btn === btnUndo) {
      if (currentScreen !== 'game' || waitingForEngine) return null;
    }
    return btn;
  }

  document.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const btn = getTickableButton(event.target);
    if (!btn) return;
    audio.unlock();
    audio.play('tick', getButtonTickVariant(btn));
    lastPointerTickBtn = btn;
    lastPointerTickAt = performance.now();
  }, true);

  document.addEventListener('click', (event) => {
    const btn = getTickableButton(event.target);
    if (!btn) return;
    if (btn === lastPointerTickBtn && performance.now() - lastPointerTickAt < 600) {
      lastPointerTickBtn = null;
      return;
    }
    audio.unlock();
    audio.play('tick', getButtonTickVariant(btn));
  }, true);

  function backToMenu() {
    const leavingResult = currentScreen === 'result';
    const doReset = () => {
      cancelPendingReveal();
      cancelTypewriter();
      cancelBlockTimers();
      clearResultTimers();
      stopPreviewSpeak();
      resetTileHistory();
      resetHintsBaseline();
      resetGameBlockEntrance();
      cancelHelperTutorialTimer();
      if (helperTutorialOpen) {
        closeHelperTutorial({ skipPersist: true, returnFocus: false });
      }
      resetWordInfoState();
      sampleGameIndex = -1;
      syncSampleGameUI();
      voice.resetGame();
      setWaiting(false);
      gameStartCandidates = null;
      wrongGuessPending = false;
      activeTurnKind = 'question';
      ringSegmentCount = 0;
      ringSegments = [];
      ringGroup.innerHTML = '';
      gameNoticeEl.textContent = '';
      setRingOpen(false);
      setRingVisible(false);
      orb.reset();
    };

    if (leavingResult) {
      if (resultActionInFlight) return;
      resultActionInFlight = true;
      setResultButtonsInert();
      showScreen('menu', { onSwapped: doReset });
    } else {
      doReset();
      showScreen('menu');
    }
  }

  btnYes.addEventListener('click', answerYes);
  btnNo.addEventListener('click', answerNo);
  btnUndo.addEventListener('click', doUndo);
  btnMenu.addEventListener('click', backToMenu);

  // Helper drawer & tutorial dialog UI bindings
  if (btnWordInfoChip) {
    btnWordInfoChip.addEventListener('click', toggleWordInfoPanel);
  }
  if (btnWordInfoClose) {
    btnWordInfoClose.addEventListener('click', () => closeWordInfoPanel({ returnFocus: true }));
  }
  if (btnHelperHow) {
    btnHelperHow.addEventListener('click', () => {
      openHelperTutorial({ persist: false, returnFocusTo: btnWordInfoChip });
    });
  }
  if (btnHelperTutorialDismiss) {
    btnHelperTutorialDismiss.addEventListener('click', () => {
      if (performance.now() - helperTutorialShownAt < HELPER_TUTORIAL_GUARD_MS) return;
      closeHelperTutorial({ returnFocus: true });
    });
  }
  if (helperTutorialBackdropEl) {
    // Backdrop clicks intentionally never dismiss the tutorial dialog
    helperTutorialBackdropEl.addEventListener('click', (event) => {
      if (event.target === helperTutorialBackdropEl) {
        event.stopPropagation();
      }
    });
  }
  if (wordInfoInputEl) {
    wordInfoInputEl.addEventListener('input', () => {
      updateWordInfoAutocomplete();
      scheduleWordInfoFactsUpdate(wordInfoInputEl.value);
    });
    wordInfoInputEl.addEventListener('blur', () => {
      closeWordInfoListbox();
    });
    wordInfoInputEl.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (!wordInfoListboxOpen) updateWordInfoAutocomplete();
        if (wordInfoSuggestions.length > 0) {
          setWordInfoActiveOption(wordInfoActiveOptionIndex + 1);
        }
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (!wordInfoListboxOpen) updateWordInfoAutocomplete();
        if (wordInfoSuggestions.length > 0) {
          const next = wordInfoActiveOptionIndex <= 0
            ? wordInfoSuggestions.length - 1
            : wordInfoActiveOptionIndex - 1;
          setWordInfoActiveOption(next);
        }
      } else if (event.key === 'Enter') {
        event.preventDefault();
        if (wordInfoListboxOpen && wordInfoActiveOptionIndex >= 0 && wordInfoSuggestions[wordInfoActiveOptionIndex]) {
          selectWordInfoSuggestion(wordInfoSuggestions[wordInfoActiveOptionIndex]);
        } else {
          closeWordInfoListbox();
          flushWordInfoFactsUpdate(wordInfoInputEl.value);
        }
      }
    });
  }

  // Synced audio controls (Menu + Game status line)
  const muteButtons = [btnMute, btnMenuMute];
  const volumeSliders = [volumeSliderEl, menuVolumeSliderEl];

  function syncAudioUI() {
    const isMuted = audio.isMuted();
    const vol = audio.getVolume();
    for (const btn of muteButtons) {
      if (!btn) continue;
      btn.textContent = isMuted ? '[M] muted' : '[M] mute';
      btn.classList.toggle('is-muted', isMuted);
      btn.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
    }
    for (const slider of volumeSliders) {
      if (!slider) continue;
      if (document.activeElement !== slider) {
        slider.value = vol.toFixed(2);
      }
    }
    if (debugSoundsEl) {
      const ambBtn = debugSoundsEl.querySelector('[data-sound="ambient"]');
      if (ambBtn) {
        ambBtn.classList.toggle('is-active', audio.isAmbientEnabled() && !isMuted);
      }
    }
  }

  for (const btn of muteButtons) {
    if (btn) btn.addEventListener('click', () => audio.toggleMute());
  }

  for (const slider of volumeSliders) {
    if (!slider) continue;
    slider.addEventListener('input', () => {
      const nextVol = Number(slider.value);
      if (audio.isMuted() && nextVol > 0) {
        audio.setMuted(false);
      }
      audio.setVolume(nextVol);
    });
  }

  audio.onChange(syncAudioUI);

  // Result actions (double-click protected, deferred orb reset)
  btnResultUndo.addEventListener('click', () => {
    if (waitingForEngine || resultActionInFlight || !resultButtonsVisible) return;
    resultActionInFlight = true;
    setResultButtonsInert();
    setRingOpen(false);
    sendCommand({ cmd: 'undo' });
  });

  btnPlayAgain.addEventListener('click', () => {
    if (!currentCategory || waitingForEngine || resultActionInFlight || !resultButtonsVisible) return;
    resultActionInFlight = true;
    setResultButtonsInert();
    prepareFreshGameView({ deferReset: true });
    sendCommand({ cmd: 'start', category: currentCategory }, { withThinking: true });
  });

  btnResultMenu.addEventListener('click', () => {
    if (resultActionInFlight || !resultButtonsVisible) return;
    backToMenu();
  });

  // Sync mouse hover and DOM focus with keyboard result selection
  resultButtons.forEach((btn) => {
    const syncHover = () => {
      resultActionsEl.classList.remove('is-kb-nav');
      const idx = getVisibleResultButtons().indexOf(btn);
      if (idx >= 0 && resultSelectedIndex !== idx) {
        updateResultSelection(idx);
      }
    };
    btn.addEventListener('mouseenter', syncHover);
    btn.addEventListener('mousemove', syncHover);
    btn.addEventListener('focus', () => {
      const idx = getVisibleResultButtons().indexOf(btn);
      if (idx >= 0) updateResultSelection(idx);
    });
  });

  // Error screen action
  btnRestart.addEventListener('click', () => {
    resetWordInfoState();
    window.orb.restart();
  });

  // ---- Dev preview panel (F2 or Ctrl+Shift+D; dev builds only) ----
  const SAMPLE_GAME_TURNS = [
    {
      label: '3-12',
      payload: {
        type: 'turn',
        kind: 'question',
        text: 'Does your word have 5 or more letters?',
        attemptsLeft: 9,
        maxAttempts: 9,
        candidatesLeft: 65,
        pattern: null,
        hints: {
          minLength: 3,
          maxLength: 12,
          fromStart: [null, null, null],
          fromEnd: [null, null, null],
          alwaysLetters: [],
          neverLetters: ['X'],
        },
      },
    },
    {
      label: '5-12',
      payload: {
        type: 'turn',
        kind: 'question',
        text: 'Does your word start with the letter S?',
        attemptsLeft: 8,
        maxAttempts: 9,
        candidatesLeft: 42,
        pattern: null,
        hints: {
          minLength: 5,
          maxLength: 12,
          fromStart: [null, null, null, null, null],
          fromEnd: [null, null, null, null, null],
          alwaysLetters: [],
          neverLetters: ['Q', 'X', 'Z'],
        },
      },
    },
    {
      label: '5-9 S',
      payload: {
        type: 'turn',
        kind: 'question',
        text: 'Does your word have 9 letters?',
        attemptsLeft: 7,
        maxAttempts: 9,
        candidatesLeft: 11,
        pattern: null,
        hints: {
          minLength: 5,
          maxLength: 9,
          fromStart: ['S', null, null, null, null],
          fromEnd: [null, null, null, null, null],
          alwaysLetters: ['S'],
          neverLetters: ['J', 'Q', 'X', 'Z'],
        },
      },
    },
    {
      label: '9-9',
      payload: {
        type: 'turn',
        kind: 'question',
        text: 'Does your word contain the letter E?',
        attemptsLeft: 6,
        maxAttempts: 9,
        candidatesLeft: 3,
        pattern: 'S _ _ _ _ _ _ _ _',
        hints: {
          minLength: 9,
          maxLength: 9,
          fromStart: ['S', null, null, null, null, null, null, null, null],
          fromEnd: ['S', null, null, null, null, null, null, null, null],
          alwaysLetters: ['E', 'S'],
          neverLetters: ['J', 'Q', 'V', 'W', 'X', 'Z'],
        },
      },
    },
  ];

  function syncSampleGameUI() {
    if (!debugSampleStepBtn || !debugSampleBackBtn) return;
    const active = sampleGameIndex >= 0 && sampleGameIndex < SAMPLE_GAME_TURNS.length;
    debugSampleBackBtn.disabled = !active || sampleGameIndex <= 0;
    if (debugSampleStatusEl) {
      debugSampleStatusEl.textContent = active
        ? `(${sampleGameIndex + 1}/${SAMPLE_GAME_TURNS.length} · ${SAMPLE_GAME_TURNS[sampleGameIndex].label})`
        : '';
    }
  }

  const FAKE_TURNS = [
    {
      label: '3-12 (none)',
      payload: {
        type: 'turn',
        kind: 'question',
        text: 'Does your word have 8 or more letters?',
        attemptsLeft: 9,
        maxAttempts: 9,
        candidatesLeft: 65,
        pattern: null,
        hints: {
          minLength: 3,
          maxLength: 12,
          fromStart: [null, null, null],
          fromEnd: [null, null, null],
          alwaysLetters: [],
          neverLetters: [],
        },
      },
    },
    {
      label: '8-12',
      payload: {
        type: 'turn',
        kind: 'question',
        text: 'Does your word contain double letters?',
        attemptsLeft: 8,
        maxAttempts: 9,
        candidatesLeft: 18,
        pattern: null,
        hints: {
          minLength: 8,
          maxLength: 12,
          fromStart: [null, null, null, null, null, null, null, null],
          fromEnd: [null, null, null, null, null, null, null, null],
          alwaysLetters: [],
          neverLetters: ['Q', 'X', 'Z'],
        },
      },
    },
    {
      label: '9-9 locked',
      payload: {
        type: 'turn',
        kind: 'question',
        text: 'Does your word start with a vowel?',
        attemptsLeft: 6,
        maxAttempts: 9,
        candidatesLeft: 5,
        pattern: '_ _ _ _ _ _ _ _ _',
        hints: {
          minLength: 9,
          maxLength: 9,
          fromStart: [null, null, null, null, null, null, null, null, null],
          fromEnd: [null, null, null, null, null, null, null, null, null],
          alwaysLetters: ['A', 'E'],
          neverLetters: ['Q', 'W', 'X', 'Z'],
        },
      },
    },
    {
      label: '5-9 start',
      payload: {
        type: 'turn',
        kind: 'question',
        text: 'Does your word contain the letter R?',
        attemptsLeft: 7,
        maxAttempts: 9,
        candidatesLeft: 11,
        pattern: null,
        hints: {
          minLength: 5,
          maxLength: 9,
          fromStart: ['S', null, null, null, null],
          fromEnd: [null, null, null, null, null],
          alwaysLetters: ['S'],
          neverLetters: ['J', 'Q', 'X', 'Z'],
        },
      },
    },
    {
      label: '5-5 both ends',
      payload: {
        type: 'turn',
        kind: 'question',
        text: 'Does your word contain the letter P?',
        attemptsLeft: 4,
        maxAttempts: 9,
        candidatesLeft: 3,
        pattern: 'A _ _ L E',
        hints: {
          minLength: 5,
          maxLength: 5,
          fromStart: ['A', null, null, null, null],
          fromEnd: [null, null, null, 'L', 'E'],
          alwaysLetters: ['A', 'E', 'L'],
          neverLetters: ['B', 'C', 'D', 'F', 'G', 'H', 'I', 'J', 'K', 'Q', 'X', 'Z'],
        },
      },
    },
    {
      label: '5-9 + ends',
      payload: {
        type: 'turn',
        kind: 'question',
        text: 'Does your word contain repeating letters?',
        attemptsLeft: 5,
        maxAttempts: 9,
        candidatesLeft: 6,
        pattern: null,
        hints: {
          minLength: 5,
          maxLength: 9,
          fromStart: ['S', null, null, null, null],
          fromEnd: [null, null, null, 'E', 'S'],
          alwaysLetters: ['E', 'S'],
          neverLetters: ['C', 'F', 'J', 'K', 'Q', 'V', 'W', 'X', 'Z'],
        },
      },
    },
    {
      label: '5-9 lean',
      payload: {
        type: 'turn',
        kind: 'question',
        text: 'Does your word contain the letter R?',
        attemptsLeft: 7,
        maxAttempts: 9,
        candidatesLeft: 8,
        pattern: null,
        hints: {
          minLength: 5,
          maxLength: 9,
          fromStart: ['S', null, null, null, null],
          fromEnd: [null, null, null, null, null],
          alwaysLetters: ['S'],
          neverLetters: ['J', 'Q', 'X', 'Z'],
          lean: [
            null,
            { letter: 'T', share: 0.75 },
            { letter: 'R', share: 0.5 },
            { letter: 'A', share: 0.34 },
            null,
            { letter: 'E', share: 0.62 },
            { letter: 'R', share: 0.42 },
            null,
            null,
          ],
        },
      },
    },
    {
      label: '5-5 lean',
      payload: {
        type: 'turn',
        kind: 'question',
        text: 'Does your word contain double letters?',
        attemptsLeft: 5,
        maxAttempts: 9,
        candidatesLeft: 4,
        pattern: 'A _ _ _ E',
        hints: {
          minLength: 5,
          maxLength: 5,
          fromStart: ['A', null, null, null, null],
          fromEnd: [null, null, null, null, 'E'],
          alwaysLetters: ['A', 'E'],
          neverLetters: ['B', 'C', 'D', 'F', 'G', 'H', 'I', 'J', 'K', 'Q', 'X', 'Z'],
          lean: [
            null,
            { letter: 'P', share: 0.5 },
            { letter: 'P', share: 0.5 },
            { letter: 'L', share: 0.9 },
            null,
          ],
        },
      },
    },
    {
      label: 'Pattern only',
      payload: {
        type: 'turn',
        kind: 'guess',
        text: 'Is your word BANANA?',
        guess: 'banana',
        attemptsLeft: 3,
        maxAttempts: 9,
        candidatesLeft: 2,
        pattern: 'B _ N _ N _',
        hints: null,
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
      gameStartCandidates = null;
      resetHintsBaseline();
      sampleGameIndex = -1;
      syncSampleGameUI();
      resultSkipHintEl.classList.remove('is-shown');
      revealResultButtons(true);
      syncDebugUI();
    });

    if (debugSampleStepBtn) {
      debugSampleStepBtn.addEventListener('click', () => {
        cancelPendingReveal();
        clearResultTimers();
        stopPreviewSpeak();
        if (!currentCategory) currentCategory = 'Preview';

        if (sampleGameIndex < 0 || sampleGameIndex >= SAMPLE_GAME_TURNS.length - 1) {
          sampleGameIndex = 0;
          gameStartCandidates = null;
          resetHintsBaseline();
          resetTileHistory();
          resetGameBlockEntrance();
        } else {
          sampleGameIndex += 1;
        }

        syncSampleGameUI();
        revealTurn(SAMPLE_GAME_TURNS[sampleGameIndex].payload);
      });
    }

    if (debugLayoutCheckBtn) {
      debugLayoutCheckBtn.addEventListener('click', () => {
        runLayoutShiftCheck();
      });
    }

    if (debugSampleBackBtn) {
      debugSampleBackBtn.addEventListener('click', () => {
        if (sampleGameIndex <= 0) return;
        cancelPendingReveal();
        clearResultTimers();
        stopPreviewSpeak();
        sampleGameIndex -= 1;
        syncSampleGameUI();
        revealTurn(SAMPLE_GAME_TURNS[sampleGameIndex].payload);
      });
    }

    syncSampleGameUI();

    // Helper dev controls (fill sample word, show tutorial, reset tutorial)
    const SAMPLE_WORDINFO_WORDS = ['cherry', 'apple', 'banana', 'South Korea'];
    let sampleWordInfoIdx = 0;

    if (debugWordInfoSampleBtn) {
      debugWordInfoSampleBtn.addEventListener('click', () => {
        if (currentScreen !== 'game') {
          cancelPendingReveal();
          clearResultTimers();
          stopPreviewSpeak();
          if (!currentCategory) currentCategory = 'Preview';
          if (gameStartCandidates === null) gameStartCandidates = 65;
          revealTurn(SAMPLE_GAME_TURNS[0].payload);
          triggerGameBlockEntrance(true);
        }
        const sampleWord = SAMPLE_WORDINFO_WORDS[sampleWordInfoIdx % SAMPLE_WORDINFO_WORDS.length];
        sampleWordInfoIdx += 1;
        openWordInfoPanel({ skipFocus: true });
        if (wordInfoInputEl) wordInfoInputEl.value = sampleWord;
        closeWordInfoListbox();
        flushWordInfoFactsUpdate(sampleWord);
        if (debugWordInfoStatusEl) debugWordInfoStatusEl.textContent = `(${sampleWord})`;
      });
    }

    if (debugHelperShowTutorialBtn) {
      debugHelperShowTutorialBtn.addEventListener('click', () => {
        if (currentScreen !== 'game') {
          cancelPendingReveal();
          clearResultTimers();
          stopPreviewSpeak();
          if (!currentCategory) currentCategory = 'Preview';
          if (gameStartCandidates === null) gameStartCandidates = 65;
          revealTurn(SAMPLE_GAME_TURNS[0].payload);
          triggerGameBlockEntrance(true);
        }
        openHelperTutorial({ persist: false, returnFocusTo: btnWordInfoChip });
        if (debugWordInfoStatusEl) debugWordInfoStatusEl.textContent = '(tutorial shown)';
      });
    }

    if (debugHelperResetTutorialBtn) {
      debugHelperResetTutorialBtn.addEventListener('click', () => {
        setHelperTutorialDismissedFlag(false);
        if (debugWordInfoStatusEl) debugWordInfoStatusEl.textContent = '(tutorial reset)';
      });
    }

    for (const sample of FAKE_TURNS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'debug-btn';
      btn.textContent = sample.label;
      btn.addEventListener('click', () => {
        cancelPendingReveal();
        clearResultTimers();
        stopPreviewSpeak();
        sampleGameIndex = -1;
        syncSampleGameUI();
        hintsBaseline = null;
        hintsBaselineCaptured = true;
        if (!currentCategory) currentCategory = 'Preview';
        if (gameStartCandidates === null) gameStartCandidates = 65;
        revealTurn(sample.payload);
      });
      debugTurnsEl.appendChild(btn);
    }

    const soundTests = [
      { id: 'ambient', label: 'ambient (toggle)', action: () => audio.toggleAmbient() },
      { id: 'tick', label: 'tick', action: () => audio.play('tick') },
      { id: 'hover', label: 'hover', action: () => audio.play('hover') },
      { id: 'question', label: 'question', action: () => audio.play('question') },
      { id: 'flip', label: 'flip', action: () => audio.play('flip', 0) },
      { id: 'guess', label: 'guess', action: () => audio.play('guess') },
      { id: 'win', label: 'win', action: () => audio.play('win') },
      { id: 'lose', label: 'lose', action: () => audio.play('lose') },
    ];

    for (const item of soundTests) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'debug-btn';
      btn.dataset.sound = item.id;
      btn.textContent = item.label;
      btn.addEventListener('click', () => {
        audio.unlock();
        item.action();
        syncAudioUI();
      });
      debugSoundsEl.appendChild(btn);
    }

    debugCloseBtn.addEventListener('click', () => {
      debugPanelEl.hidden = true;
    });
  }

  function runLayoutShiftCheck() {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const gameControlsEl = document.querySelector('.game-controls');
    const tileMetaRowEl = document.querySelector('.tile-meta-row');
    const targets = {
      orb: () => gameOrbSlotEl,
      ring: () => ringGroup,
      prefix: () => questionLeadEl,
      question: () => questionAreaEl,
      badge: () => lengthBadgeEl,
      tiles: () => tileRowEl,
      chip: () => tileMetaRowEl,
      strip: () => letterStripWrapEl,
      buttons: () => gameControlsEl,
    };

    const baselineRects = {};
    const maxShift = {};
    const keys = Object.keys(targets);
    for (const k of keys) maxShift[k] = 0;

    function sample(includeResultOrb) {
      for (const k of keys) {
        if (includeResultOrb && k !== 'orb' && k !== 'ring') continue;
        const el = k === 'orb' && includeResultOrb
          ? SCREENS.result.querySelector('[data-orb-slot]')
          : targets[k]();
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (!baselineRects[k]) {
          baselineRects[k] = rect.top;
        } else {
          const dy = Math.abs(rect.top - baselineRects[k]);
          if (dy > maxShift[k]) maxShift[k] = dy;
        }
      }
    }

    const twoLineQuestion = {
      type: 'turn',
      kind: 'question',
      text: 'Does your word start with a vowel and contain at least one repeating letter anywhere inside it?',
      attemptsLeft: 7,
      maxAttempts: 9,
      candidatesLeft: 14,
      pattern: null,
      hints: {
        minLength: 5,
        maxLength: 9,
        fromStart: ['S', null, null, null, null],
        fromEnd: [null, null, null, 'E', 'S'],
        alwaysLetters: ['S', 'E'],
        neverLetters: ['Q', 'X', 'Z'],
      },
    };

    const steps = [
      { label: '3-12', payload: SAMPLE_GAME_TURNS[0].payload },
      { label: '8-12', payload: {
          type: 'turn', kind: 'question', text: 'Does your word contain double letters?',
          attemptsLeft: 8, maxAttempts: 9, candidatesLeft: 18, pattern: null,
          hints: { minLength: 8, maxLength: 12, fromStart: [null,null,null,null,null,null,null,null], fromEnd: [null,null,null,null,null,null,null,null], alwaysLetters: [], neverLetters: ['Q','X','Z'] }
        }
      },
      { label: '2-line', payload: twoLineQuestion },
      { label: '9-9', payload: SAMPLE_GAME_TURNS[3].payload },
      { label: 'undo 8-12', payload: {
          type: 'turn', kind: 'question', text: 'Does your word contain double letters?',
          attemptsLeft: 8, maxAttempts: 9, candidatesLeft: 18, pattern: null,
          hints: { minLength: 8, maxLength: 12, fromStart: [null,null,null,null,null,null,null,null], fromEnd: [null,null,null,null,null,null,null,null], alwaysLetters: [], neverLetters: ['Q','X','Z'] }
        }
      },
      { label: 'undo 3-12', payload: SAMPLE_GAME_TURNS[0].payload },
      { label: 'hints null', payload: {
          type: 'turn', kind: 'question', text: 'Short?',
          attemptsLeft: 9, maxAttempts: 9, candidatesLeft: 65, pattern: null, hints: null
        }
      },
    ];

    if (debugLayoutCheckBtn) debugLayoutCheckBtn.disabled = true;
    if (debugLayoutReportEl) {
      debugLayoutReportEl.hidden = false;
      debugLayoutReportEl.textContent = 'Running layout shift check...';
    }

    return (async () => {
      try {
        cancelPendingReveal();
        clearResultTimers();
        stopPreviewSpeak();
        if (!currentCategory) currentCategory = 'Preview';
        gameStartCandidates = null;
        resetHintsBaseline();
        resetTileHistory();
        resetGameBlockEntrance();
        showScreen('game');
        await wait(240);

        // Reveal first turn and let entrance settle before measuring steady-state positions
        triggerGameBlockEntrance(true);
        revealTurn(steps[0].payload);
        await wait(600);
        sample(false);

        for (let i = 1; i < steps.length; i++) {
          revealTurn(steps[i].payload);
          await wait(260);
          sample(false);
        }

        // Helper drawer + tutorial overlay checks: open, autocomplete, word changes, close, tutorial show/dismiss -> 0 px shift
        const wordInfoShiftKeys = ['orb', 'ring', 'question', 'buttons'];
        const wordInfoBase = {};
        const wordInfoMaxShift = {};
        for (const k of wordInfoShiftKeys) {
          const el = targets[k]();
          wordInfoBase[k] = el ? el.getBoundingClientRect().top : 0;
          wordInfoMaxShift[k] = 0;
        }
        function sampleWordInfo() {
          for (const k of wordInfoShiftKeys) {
            const el = targets[k]();
            if (!el) continue;
            const dy = Math.abs(el.getBoundingClientRect().top - wordInfoBase[k]);
            if (dy > wordInfoMaxShift[k]) wordInfoMaxShift[k] = dy;
          }
          sample(false);
        }
        const prevPreviewWords = dictWordsCache.get('Preview');
        dictWordsCache.set('Preview', ['apple', 'apricot', 'banana', 'cherry', 'cherimoya', 'cantaloupe', 'cranberry', 'peach']);

        // Tutorial show & dismiss check (without modifying persisted flag)
        openHelperTutorial({ persist: false, skipFocus: true });
        await wait(260);
        sampleWordInfo();
        closeHelperTutorial({ skipPersist: true, returnFocus: false });
        await wait(240);
        sampleWordInfo();

        openWordInfoPanel({ skipFocus: true });
        await wait(260);
        sampleWordInfo();
        const panelHeights = [];
        if (wordInfoPanelEl) panelHeights.push(wordInfoPanelEl.getBoundingClientRect().height);

        wordInfoInputEl.value = 'ch';
        updateWordInfoAutocomplete();
        flushWordInfoFactsUpdate('ch');
        await wait(60);
        sampleWordInfo();
        if (wordInfoPanelEl) panelHeights.push(wordInfoPanelEl.getBoundingClientRect().height);

        selectWordInfoSuggestion('cherry');
        await wait(60);
        sampleWordInfo();
        if (wordInfoPanelEl) panelHeights.push(wordInfoPanelEl.getBoundingClientRect().height);

        wordInfoInputEl.value = 'apple';
        flushWordInfoFactsUpdate('apple');
        await wait(60);
        sampleWordInfo();
        if (wordInfoPanelEl) panelHeights.push(wordInfoPanelEl.getBoundingClientRect().height);

        wordInfoInputEl.value = 'South Korea';
        flushWordInfoFactsUpdate('South Korea');
        await wait(60);
        sampleWordInfo();
        if (wordInfoPanelEl) panelHeights.push(wordInfoPanelEl.getBoundingClientRect().height);

        wordInfoInputEl.value = 'United States of America';
        flushWordInfoFactsUpdate('United States of America');
        await wait(60);
        sampleWordInfo();
        if (wordInfoPanelEl) panelHeights.push(wordInfoPanelEl.getBoundingClientRect().height);

        wordInfoInputEl.value = '';
        flushWordInfoFactsUpdate('');
        await wait(60);
        sampleWordInfo();
        if (wordInfoPanelEl) panelHeights.push(wordInfoPanelEl.getBoundingClientRect().height);

        closeWordInfoPanel({ returnFocus: false });
        await wait(260);
        sampleWordInfo();
        resetWordInfoState();

        if (prevPreviewWords === undefined) dictWordsCache.delete('Preview');
        else dictWordsCache.set('Preview', prevPreviewWords);

        const panelHeightDelta = panelHeights.length > 1
          ? Number((Math.max(...panelHeights) - Math.min(...panelHeights)).toFixed(2))
          : 0;

        // Extended Result screen checks: won (3-letter), won (12-letter), lost, no_word_fits -> Undo -> Play again
        const resOrbSlotEl = SCREENS.result.querySelector('[data-orb-slot]');
        const resTargets = {
          orb: () => resOrbSlotEl,
          ring: () => resOrbSlotEl ? resOrbSlotEl.querySelector('.orb-overlay') : ringGroup,
          prefix: () => resultPrefixEl,
          heading: () => resultHeadingEl,
          tiles: () => resultWordTilesEl,
          detail: () => resultDetailEl,
          skipHint: () => resultSkipHintEl,
          actions: () => resultActionsEl,
          btnUndo: () => btnResultUndo,
          btnPlayAgain: () => btnPlayAgain,
          btnMenu: () => btnResultMenu,
        };
        const resKeys = Object.keys(resTargets);
        const resBase = {};
        const resMaxShift = {};
        for (const k of resKeys) resMaxShift[k] = 0;
        const btnRowTops = {};
        let resMutations = 0;

        function sampleResult(tag) {
          for (const k of resKeys) {
            const el = resTargets[k]();
            if (!el) continue;
            // Use offsetTop for buttons (their fade-up intentionally uses translateY(6px)->0),
            // and getBoundingClientRect().top for all reserved rows/orb/ring.
            const isBtn = k === 'btnUndo' || k === 'btnPlayAgain' || k === 'btnMenu';
            const y = isBtn ? el.offsetTop : el.getBoundingClientRect().top;
            if (resBase[k] === undefined) {
              resBase[k] = y;
            } else {
              const dy = Math.abs(y - resBase[k]);
              if (dy > resMaxShift[k]) resMaxShift[k] = dy;
            }
          }
          if (tag) {
            btnRowTops[tag] = Number(resultActionsEl.getBoundingClientRect().top.toFixed(2));
          }
        }

        const resultSeq = [
          { tag: 'won3', msg: { type: 'end', result: 'won', attemptsUsed: 4, maxAttempts: 9, word: 'fig' } },
          { tag: 'won12', msg: { type: 'end', result: 'won', attemptsUsed: 7, maxAttempts: 9, word: 'passionfruit' } },
          { tag: 'lost', msg: { type: 'end', result: 'lost', attemptsUsed: 9, maxAttempts: 9 } },
          { tag: 'no_word_fits', msg: { type: 'end', result: 'no_word_fits' } },
        ];

        // Pre-warm pool for mutation check after screen appears
        ensureResultTilePool(12);
        const observer = new MutationObserver((records) => {
          for (const rec of records) {
            if (rec.type === 'childList' && (rec.addedNodes.length > 0 || rec.removedNodes.length > 0)) {
              resMutations += 1;
            }
          }
        });

        let result12Fit = true;
        let resHiddenCount = 0;
        let resDisplayNoneCount = 0;

        for (const item of resultSeq) {
          renderResult(item.msg);
          await wait(140); // after screen crossfade swap
          sampleResult(item.tag);

          observer.observe(resultBlockEl, { childList: true, subtree: true });
          await wait(200);
          sampleResult();
          await wait(450);
          sampleResult();
          await wait(280); // buttons settled
          sampleResult(item.tag);
          observer.disconnect();

          if (item.tag === 'won12') {
            const activeCards = Array.from(resultWordTilesEl.querySelectorAll('.tile-card:not(.is-unused)'));
            const rects = activeCards.map((c) => c.getBoundingClientRect());
            result12Fit = activeCards.length === 12;
            for (let i = 0; i < rects.length; i++) {
              if (rects[i].left < 0 || rects[i].right > window.innerWidth) result12Fit = false;
              if (i > 0 && rects[i - 1].right > rects[i].left + 0.1) result12Fit = false;
            }
          }

          resHiddenCount += resultBlockEl.querySelectorAll('[hidden]').length;
          resDisplayNoneCount += Array.from(resultBlockEl.querySelectorAll('*')).filter(
            (el) => getComputedStyle(el).display === 'none'
          ).length;
        }

        // Test Undo from no_word_fits back to game (orb preserved, not reset)
        const orbFocusBeforeUndo = orb.getValues().focus;
        renderResult({ type: 'end', result: 'no_word_fits' });
        await wait(1000);
        setRingOpen(false);
        revealTurn(steps[0].payload);
        triggerGameBlockEntrance(true);
        await wait(250);
        const undoPreservedOrb = orb.getState() !== 'idle';

        // Test Play again deferred reset
        renderResult({ type: 'end', result: 'won', attemptsUsed: 5, maxAttempts: 9, word: 'banana' });
        await wait(1000);
        prepareFreshGameView({ deferReset: true });
        await wait(250);
        revealTurn(steps[0].payload);
        triggerGameBlockEntrance(true);
        await wait(250);

        const rounded = {};
        let allZero = true;
        for (const k of keys) {
          const val = Number(maxShift[k].toFixed(2));
          rounded[k] = val;
          if (val > 0.01) allZero = false;
        }

        const wordInfoRounded = {};
        let wordInfoAllZero = true;
        for (const k of wordInfoShiftKeys) {
          const val = Number(wordInfoMaxShift[k].toFixed(2));
          wordInfoRounded[k] = val;
          if (val > 0.01) wordInfoAllZero = false;
        }
        const panelHeightStable = panelHeightDelta <= 0.01;

        const resRounded = {};
        let resAllZero = true;
        for (const k of resKeys) {
          const val = Number(resMaxShift[k].toFixed(2));
          resRounded[k] = val;
          if (val > 0.01) resAllZero = false;
        }

        const btnTopVals = Object.values(btnRowTops);
        const btnRowsIdentical = btnTopVals.every((v) => Math.abs(v - btnTopVals[0]) <= 0.01);

        const overallPass =
          allZero &&
          wordInfoAllZero &&
          panelHeightStable &&
          resAllZero &&
          btnRowsIdentical &&
          result12Fit &&
          resHiddenCount === 0 &&
          resDisplayNoneCount === 0 &&
          resMutations === 0;

        const lines = [
          `viewport: ${window.innerWidth}x${window.innerHeight}`,
          `status: ${overallPass ? 'PASS (0 px shift)' : 'FAIL'}`,
          '-- game --',
          ...keys.map((k) => `${k.padEnd(9)} max dy: ${rounded[k]} px`),
          '-- helper --',
          ...wordInfoShiftKeys.map((k) => `${k.padEnd(9)} max dy: ${wordInfoRounded[k]} px`),
          `panel dh: ${panelHeightDelta} px`,
          '-- result --',
          ...resKeys.map((k) => `${k.padEnd(12)} max dy: ${resRounded[k]} px`),
          `btnRow identical: ${btnRowsIdentical} (${JSON.stringify(btnRowTops)})`,
          `12 tiles fit: ${result12Fit}, hidden: ${resHiddenCount}, display:none: ${resDisplayNoneCount}, muts: ${resMutations}`,
          `undo orb live: ${undoPreservedOrb}`,
        ];
        if (debugLayoutReportEl) {
          debugLayoutReportEl.textContent = lines.join('\n');
        }
        return {
          viewport: `${window.innerWidth}x${window.innerHeight}`,
          allZero,
          wordInfoAllZero,
          panelHeightDelta,
          panelHeightStable,
          wordInfoMaxShift: wordInfoRounded,
          resAllZero,
          btnRowsIdentical,
          btnRowTops,
          result12Fit,
          resHiddenCount,
          resDisplayNoneCount,
          resMutations,
          undoPreservedOrb,
          orbFocusBeforeUndo,
          overallPass,
          maxShift: rounded,
          resMaxShift: resRounded,
        };
      } finally {
        if (debugLayoutCheckBtn) debugLayoutCheckBtn.disabled = false;
      }
    })();
  }

  window.addEventListener('resize', () => {
    if (activeTileCount > 0) {
      updateTilePositions(activeTileCount);
    }
    if (resultTileCount > 0) {
      positionResultTiles(resultTileCount);
    }
    if (resultActiveButtons.length > 0) {
      positionResultButtons(resultActiveButtons);
    }
    if (currentScreen === 'game') {
      updateHelperOrbOverlap();
    }
  });

  function toggleDebugPanel() {
    if (!devPanelAllowed || !debugPanelEl) return;
    debugPanelEl.hidden = !debugPanelEl.hidden;
    if (!debugPanelEl.hidden) {
      syncDebugUI();
      syncAudioUI();
    }
  }

  buildLetterStrip();
  buildDebugPanel();
  applyStatusLineVisibility();
  syncAudioUI();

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

    // While Helper tutorial modal is open, suspend all gameplay shortcuts and trap focus inside
    if (helperTutorialOpen) {
      if (event.key === 'F11') return;
      if (event.key === 'Tab') {
        event.preventDefault();
        if (btnHelperTutorialDismiss) btnHelperTutorialDismiss.focus();
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        playShortcutTick();
        closeHelperTutorial({ returnFocus: false });
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        if (performance.now() - helperTutorialShownAt < HELPER_TUTORIAL_GUARD_MS) {
          return;
        }
        playShortcutTick();
        closeHelperTutorial({ returnFocus: false });
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) return;

    // Inside an editable input: ignore global hotkeys (Y, N, U, M, I, H), handle Esc only
    if (isEditableElement(document.activeElement)) {
      if (event.key === 'Escape') {
        if (currentScreen === 'dictionary') {
          event.preventDefault();
          playShortcutTick();
          if (dictSearchEl.value !== '') {
            dictSearchEl.value = '';
            renderDictionaryWords();
          } else {
            dictSearchEl.blur();
            showScreen('menu');
          }
        } else if (currentScreen === 'game' && wordInfoPanelOpen) {
          event.preventDefault();
          playShortcutTick();
          if (wordInfoListboxOpen) {
            closeWordInfoListbox();
          } else {
            closeWordInfoPanel({ returnFocus: true });
          }
        }
      }
      return;
    }

    const key = event.key.toLowerCase();

    if (key === 'm') {
      event.preventDefault();
      if (audio.isMuted()) {
        audio.toggleMute();
        playShortcutTick();
      } else {
        playShortcutTick();
        audio.toggleMute();
      }
      return;
    }

    if (currentScreen === 'game') {
      if (key === 'h') {
        event.preventDefault();
        playShortcutTick();
        toggleWordInfoPanel();
      } else if (key === 'y') {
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
        playShortcutTick();
        toggleStatusLine();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        playShortcutTick();
        if (wordInfoListboxOpen) {
          closeWordInfoListbox();
        } else if (wordInfoPanelOpen) {
          closeWordInfoPanel({ returnFocus: true });
        } else {
          backToMenu();
        }
      }
    } else if (
      event.key === 'Escape' &&
      (currentScreen === 'dictionary' || currentScreen === 'rules')
    ) {
      event.preventDefault();
      playShortcutTick();
      backToMenu();
    }
  });

  // Initial mount on Menu screen
  showScreen('menu');

  // Notify main process once fonts and initial menu frame are painted
  if (typeof window.orb.markReady === 'function') {
    let readySent = false;
    const sendReadyOnce = () => {
      if (readySent) return;
      readySent = true;
      window.orb.markReady();
    };
    const fontsReady =
      document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function'
        ? document.fonts.ready
        : Promise.resolve();
    const readyFallback = setTimeout(sendReadyOnce, 1500);
    fontsReady
      .then(() => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            clearTimeout(readyFallback);
            sendReadyOnce();
          });
        });
      })
      .catch(() => {
        clearTimeout(readyFallback);
        sendReadyOnce();
      });
  }

  // Check whether packaged (F2 dev panel is only enabled when not packaged)
  if (typeof window.orb.isPackaged === 'function') {
    window.orb.isPackaged().then((packaged) => {
      devPanelAllowed = !packaged;
      if (packaged && debugPanelEl) {
        debugPanelEl.remove();
      } else if (!packaged) {
        window.__runLayoutShiftCheck = runLayoutShiftCheck;
      }
    });
  }

  window.orb.checkEngine().then((status) => {
    if (status && status.status === 'error') {
      showEngineError(status.error);
    }
  });
})();
