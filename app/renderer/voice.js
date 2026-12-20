'use strict';

// Dry, observant AI copy (DESIGN_V2.md section 9).
// Edit all phrasing in LINES below; the engine's question text is always kept intact and unchanged.
(function () {
  // Focus threshold (0..1) where "I'm close." appears once per game.
  const CLOSE_FOCUS_THRESHOLD = 0.70;

  const LINES = {
    questionPrefix: [
      '',
      'Next.',
      'Narrowing down.',
      'Checking.',
      'One more thing.',
    ],
    close: "I'm close.",
    guessIntro: 'I think I have it.',
    wrongGuess: 'Wrong. Adjusting.',
    win: 'Got it.',
    lose: "I couldn't read it.",
    noWordFits: "Your answers don't match any word I know. Undo?",
  };

  let lastPrefixIndex = -1;
  let closeAnnounced = false;

  function pickQuestionPrefix() {
    const options = LINES.questionPrefix;
    if (!Array.isArray(options) || options.length === 0) return '';
    if (options.length === 1) {
      lastPrefixIndex = 0;
      return options[0];
    }

    let idx = Math.floor(Math.random() * options.length);
    if (idx === lastPrefixIndex) {
      idx = (idx + 1 + Math.floor(Math.random() * (options.length - 1))) % options.length;
    }
    lastPrefixIndex = idx;
    return options[idx];
  }

  function resetGame() {
    lastPrefixIndex = -1;
    closeAnnounced = false;
  }

  function getTurnLead(context) {
    const ctx = context || {};
    const isGuess = ctx.kind === 'guess';
    const focus = typeof ctx.focus === 'number' ? ctx.focus : 0;

    if (ctx.afterWrongGuess) {
      return isGuess ? `${LINES.wrongGuess} ${LINES.guessIntro}` : LINES.wrongGuess;
    }

    if (isGuess) {
      return LINES.guessIntro;
    }

    if (!closeAnnounced && focus >= CLOSE_FOCUS_THRESHOLD) {
      closeAnnounced = true;
      return LINES.close;
    }

    return pickQuestionPrefix();
  }

  function getWinLine() {
    return LINES.win;
  }

  function getLoseLine() {
    return LINES.lose;
  }

  function getNoWordFitsLine() {
    return LINES.noWordFits;
  }

  window.Voice = {
    LINES,
    CLOSE_FOCUS_THRESHOLD,
    resetGame,
    pickQuestionPrefix,
    getTurnLead,
    getWinLine,
    getLoseLine,
    getNoWordFitsLine,
  };
})();
