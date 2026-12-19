/* app.js — UI & game flow. Calls Engine (engine.js). No algorithm logic here. */
"use strict";

(function () {

  // -----------------------------------------------------------------------
  // DOM references
  // -----------------------------------------------------------------------
  var startScreen   = document.getElementById("start-screen");
  var gameScreen    = document.getElementById("game-screen");
  var endScreen     = document.getElementById("end-screen");
  var errorScreen   = document.getElementById("error-screen");

  var headerEmoji      = document.getElementById("header-emoji");
  var categorySelector = document.getElementById("category-selector");
  var startSubtitle    = document.getElementById("start-subtitle");
  var wordChips        = document.getElementById("word-chips") || document.getElementById("fruit-chips");
  var startBtn         = document.getElementById("start-btn");

  var attemptLabel  = document.getElementById("attempt-label");
  var progressFill  = document.getElementById("progress-fill");
  var questionCard  = document.getElementById("question-card");
  var questionText  = document.getElementById("question-text");
  var yesBtn        = document.getElementById("yes-btn");
  var noBtn         = document.getElementById("no-btn");
  var historyList   = document.getElementById("history-list");
  var undoBtn       = document.getElementById("undo-btn");
  var reasonToggle  = document.getElementById("reason-toggle");
  var reasonPanel   = document.getElementById("reason-panel");
  var reasonText    = document.getElementById("reason-text");
  var candidateCount = document.getElementById("candidate-count");

  var endTitle      = document.getElementById("end-title");
  var endMessage    = document.getElementById("end-message");
  var playAgainBtn  = document.getElementById("play-again-btn");

  var errorMessage    = document.getElementById("error-message");
  var errorUndoBtn    = document.getElementById("error-undo-btn");
  var errorRestartBtn = document.getElementById("error-restart-btn");

  // -----------------------------------------------------------------------
  // Game & Category state
  // -----------------------------------------------------------------------
  var currentCategory = "fruits";
  var state;    // { category, pool, history, attempt, undoStack, rng, currentMove, bank }

  function initState() {
    var seed = (Math.random() * 4294967296) >>> 0;
    var bank = Engine.buildBank(currentCategory);
    state = {
      category: currentCategory,
      pool: bank.map(function (_, i) { return i; }),
      history: [],      // bucket strings (null for guess turns)
      attempt: 1,
      undoStack: [],     // snapshots for Undo
      rng: Engine.mulberry32(seed),
      currentMove: null,
      bank: bank
    };
  }

  // -----------------------------------------------------------------------
  // Screen management
  // -----------------------------------------------------------------------
  function showScreen(screen) {
    startScreen.classList.add("hidden");
    gameScreen.classList.add("hidden");
    endScreen.classList.add("hidden");
    errorScreen.classList.add("hidden");
    screen.classList.remove("hidden");
  }

  // -----------------------------------------------------------------------
  // START screen & Category selection
  // -----------------------------------------------------------------------
  function renderChips(catId) {
    wordChips.innerHTML = "";
    var bank = Engine.buildBank(catId);
    for (var i = 0; i < bank.length; i++) {
      var chip = document.createElement("span");
      chip.className = "chip";
      chip.textContent = bank[i].name;
      wordChips.appendChild(chip);
    }
  }

  function selectCategory(catId) {
    if (!Engine.CATEGORIES[catId]) return;
    currentCategory = catId;
    var catInfo = Engine.CATEGORIES[catId];

    if (headerEmoji) {
      headerEmoji.textContent = catInfo.emoji;
    }

    if (startSubtitle) {
      startSubtitle.textContent = "Think of one of these " + catInfo.words.length + " " +
        catInfo.name.toLowerCase() + ". Answer honestly, I'll try to guess it in " +
        Engine.MAX_ATTEMPTS + " attempts.";
    }

    if (categorySelector) {
      var buttons = categorySelector.querySelectorAll(".cat-btn");
      for (var i = 0; i < buttons.length; i++) {
        var btn = buttons[i];
        var isTarget = btn.getAttribute("data-category") === catId;
        btn.classList.toggle("active", isTarget);
        btn.setAttribute("aria-selected", isTarget ? "true" : "false");
      }
    }

    renderChips(catId);
  }

  function setupStartScreen() {
    if (categorySelector) {
      var buttons = categorySelector.querySelectorAll(".cat-btn");
      for (var i = 0; i < buttons.length; i++) {
        (function (btn) {
          btn.addEventListener("click", function () {
            var catId = btn.getAttribute("data-category");
            selectCategory(catId);
          });
        })(buttons[i]);
      }
    }
    selectCategory(currentCategory);
  }

  // -----------------------------------------------------------------------
  // Render current game state
  // -----------------------------------------------------------------------
  function poolWords() {
    var words = [];
    for (var i = 0; i < state.pool.length; i++) {
      words.push(state.bank[state.pool[i]]);
    }
    return words;
  }

  function showError() {
    var catInfo = (state && state.category && Engine.CATEGORIES[state.category]) ?
      Engine.CATEGORIES[state.category] : Engine.CATEGORIES.fruits;
    if (errorMessage) {
      errorMessage.textContent = "No " + catInfo.singular + " fits your answers. Did you answer something by mistake?";
    }
    showScreen(errorScreen);
  }

  function presentMove() {
    var pool = poolWords();
    if (pool.length === 0) {
      showError();
      return;
    }

    var move = Engine.chooseMove(pool, state.history, state.attempt, state.rng);
    state.currentMove = move;

    // Update attempt counter & progress
    attemptLabel.textContent = "Attempt " + state.attempt + " of " + Engine.MAX_ATTEMPTS;
    var pct = ((state.attempt - 1) / Engine.MAX_ATTEMPTS) * 100;
    progressFill.style.width = pct + "%";

    // Update question card
    if (move.kind === "guess") {
      questionText.textContent = "Is it " + move.payload.name + "?";
      questionCard.className = "card guess-card";
    } else {
      questionText.textContent = move.payload.text;
      questionCard.className = "card ask-card";
    }

    // Reasoning panel
    reasonText.textContent = move.reason;
    candidateCount.textContent = pool.length + " candidate" + (pool.length !== 1 ? "s" : "") + " remaining";

    // Undo button
    undoBtn.disabled = state.undoStack.length === 0;

    showScreen(gameScreen);
  }

  function renderHistory() {
    historyList.innerHTML = "";
    for (var i = state.undoStack.length - 1; i >= 0; i--) {
      var entry = state.undoStack[i];
      var li = document.createElement("li");
      li.innerHTML = "<span class='hist-num'>#" + entry.attempt + "</span> " +
        "<span class='hist-q'>" + escapeHtml(entry.questionText) + "</span> " +
        "<span class='hist-a " + (entry.answer ? "hist-yes" : "hist-no") + "'>" +
        (entry.answer ? "Yes" : "No") + "</span>";
      historyList.appendChild(li);
    }
  }

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  // -----------------------------------------------------------------------
  // Answer handlers
  // -----------------------------------------------------------------------
  function answer(yes) {
    var move = state.currentMove;

    // Save undo snapshot
    state.undoStack.push({
      pool: state.pool.slice(),
      history: state.history.slice(),
      attempt: state.attempt,
      questionText: move.kind === "guess"
        ? "Is it " + move.payload.name + "?"
        : move.payload.text,
      answer: yes
    });

    if (move.kind === "guess") {
      state.history.push(null);
      if (yes) {
        // WIN!
        endTitle.textContent = "🎉";
        endMessage.textContent = "Got it in " + state.attempt + " attempt" + (state.attempt !== 1 ? "s" : "") + "!";
        showScreen(endScreen);
        renderHistory();
        return;
      }
      // Wrong guess — remove that word
      var guessedName = move.payload.name;
      state.pool = state.pool.filter(function (idx) {
        return state.bank[idx].name !== guessedName;
      });
    } else {
      state.history.push(move.payload.bucket);
      // Filter pool by answer
      var q = move.payload;
      state.pool = state.pool.filter(function (idx) {
        return Engine.evaluate(q, state.bank[idx]) === yes;
      });
    }

    state.attempt++;

    // Check loss condition
    if (state.attempt > Engine.MAX_ATTEMPTS) {
      endTitle.textContent = "😅";
      endMessage.textContent = "You beat me! I couldn't guess it in " + Engine.MAX_ATTEMPTS + " attempts.";
      showScreen(endScreen);
      renderHistory();
      return;
    }

    // Check empty pool (contradictory answers)
    if (state.pool.length === 0) {
      showError();
      renderHistory();
      return;
    }

    renderHistory();
    presentMove();
  }

  // -----------------------------------------------------------------------
  // Undo
  // -----------------------------------------------------------------------
  function undo() {
    if (state.undoStack.length === 0) return;
    var snap = state.undoStack.pop();
    state.pool = snap.pool;
    state.history = snap.history;
    state.attempt = snap.attempt;
    renderHistory();
    presentMove();
  }

  // -----------------------------------------------------------------------
  // Event bindings
  // -----------------------------------------------------------------------
  startBtn.addEventListener("click", function () {
    initState();
    renderHistory();
    presentMove();
  });

  yesBtn.addEventListener("click", function () { answer(true); });
  noBtn.addEventListener("click", function () { answer(false); });
  undoBtn.addEventListener("click", undo);

  reasonToggle.addEventListener("change", function () {
    reasonPanel.classList.toggle("hidden", !reasonToggle.checked);
  });

  playAgainBtn.addEventListener("click", function () {
    showScreen(startScreen);
  });

  errorUndoBtn.addEventListener("click", function () {
    undo();
    // After undo we might be back in game screen, but undo() calls presentMove
    // which shows gameScreen already.
  });

  errorRestartBtn.addEventListener("click", function () {
    showScreen(startScreen);
  });

  // -----------------------------------------------------------------------
  // Init
  // -----------------------------------------------------------------------
  setupStartScreen();
  showScreen(startScreen);

})();
