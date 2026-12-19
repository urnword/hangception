/* engine.js — Pure algorithm, NO DOM access. Direct port of the Python. */
"use strict";

var Engine = (function () {

  // -----------------------------------------------------------------------
  // Constants
  // -----------------------------------------------------------------------
  var MAX_ATTEMPTS = 10;
  var VOWELS = "aeiou";
  var EPS = 1e-9;

  // Question buckets
  var LENGTH = "LENGTH";
  var VOWEL = "VOWEL_STRUCTURE";
  var LETTER = "LETTER_PATTERN";
  var POSITIONAL = "POSITIONAL";

  // -----------------------------------------------------------------------
  // 1. WORD BANKS & CATEGORIES (popularity order inside each tier)
  // -----------------------------------------------------------------------
  var RAW_FRUITS = [
    // Tier 1: Very common / household staples (20)
    ["apple", 1], ["banana", 1], ["orange", 1], ["strawberry", 1],
    ["grape", 1], ["mango", 1], ["watermelon", 1], ["pineapple", 1],
    ["lemon", 1], ["peach", 1], ["cherry", 1], ["blueberry", 1],
    ["pear", 1], ["lime", 1], ["plum", 1], ["raspberry", 1],
    ["blackberry", 1], ["coconut", 1], ["kiwi", 1], ["avocado", 1],

    // Tier 2: Familiar grocery / market fruits (30)
    ["grapefruit", 2], ["cantaloupe", 2], ["honeydew", 2], ["pomegranate", 2],
    ["apricot", 2], ["fig", 2], ["papaya", 2], ["guava", 2],
    ["cranberry", 2], ["nectarine", 2], ["tangerine", 2], ["mandarin", 2],
    ["clementine", 2], ["persimmon", 2], ["date", 2], ["lychee", 2],
    ["melon", 2], ["olive", 2], ["tomato", 2], ["plantain", 2],
    ["passionfruit", 2], ["dragonfruit", 2], ["starfruit", 2], ["jackfruit", 2],
    ["durian", 2], ["gooseberry", 2], ["elderberry", 2], ["boysenberry", 2],
    ["mulberry", 2], ["currant", 2],

    // Tier 3: Specialty, tropical, wild & regional fruits (50)
    ["kumquat", 3], ["pomelo", 3], ["yuzu", 3], ["tamarind", 3],
    ["breadfruit", 3], ["loquat", 3], ["quince", 3], ["soursop", 3],
    ["cherimoya", 3], ["sweetsop", 3], ["sapodilla", 3], ["rambutan", 3],
    ["mangosteen", 3], ["longan", 3], ["salak", 3], ["feijoa", 3],
    ["jabuticaba", 3], ["pitaya", 3], ["acai", 3], ["lucuma", 3],
    ["carambola", 3], ["jujube", 3], ["pawpaw", 3], ["ackee", 3],
    ["bilberry", 3], ["lingonberry", 3], ["cloudberry", 3], ["huckleberry", 3],
    ["chokeberry", 3], ["blackcurrant", 3], ["redcurrant", 3], ["whitecurrant", 3],
    ["medlar", 3], ["crabapple", 3], ["rowan", 3], ["serviceberry", 3],
    ["barberry", 3], ["hackberry", 3], ["salmonberry", 3], ["thimbleberry", 3],
    ["tayberry", 3], ["loganberry", 3], ["marionberry", 3], ["dewberry", 3],
    ["noni", 3], ["bergamot", 3], ["ugli", 3], ["calamansi", 3],
    ["tamarillo", 3], ["bilimbi", 3]
  ];

  var RAW_COUNTRIES = [
    // Tier 1: Prominent / most globally recognized countries (25)
    ["france", 1], ["germany", 1], ["italy", 1], ["spain", 1],
    ["japan", 1], ["china", 1], ["brazil", 1], ["canada", 1],
    ["australia", 1], ["mexico", 1], ["india", 1], ["russia", 1],
    ["egypt", 1], ["argentina", 1], ["greece", 1], ["sweden", 1],
    ["norway", 1], ["switzerland", 1], ["portugal", 1], ["turkey", 1],
    ["thailand", 1], ["vietnam", 1], ["indonesia", 1], ["ireland", 1],
    ["poland", 1],

    // Tier 2: Widely known nations across continents (35)
    ["austria", 2], ["belgium", 2], ["denmark", 2], ["finland", 2],
    ["netherlands", 2], ["chile", 2], ["colombia", 2], ["peru", 2],
    ["cuba", 2], ["jamaica", 2], ["morocco", 2], ["nigeria", 2],
    ["kenya", 2], ["singapore", 2], ["malaysia", 2], ["philippines", 2],
    ["pakistan", 2], ["bangladesh", 2], ["iran", 2], ["iraq", 2],
    ["israel", 2], ["ukraine", 2], ["hungary", 2], ["romania", 2],
    ["croatia", 2], ["serbia", 2], ["bulgaria", 2], ["czechia", 2],
    ["slovakia", 2], ["iceland", 2], ["panama", 2], ["uruguay", 2],
    ["venezuela", 2], ["ghana", 2], ["senegal", 2],

    // Tier 3: Recognized single-word nations (40)
    ["albania", 3], ["algeria", 3], ["angola", 3], ["armenia", 3],
    ["azerbaijan", 3], ["bahrain", 3], ["belarus", 3], ["belize", 3],
    ["benin", 3], ["bhutan", 3], ["bolivia", 3], ["botswana", 3],
    ["cambodia", 3], ["cameroon", 3], ["chad", 3], ["cyprus", 3],
    ["ecuador", 3], ["estonia", 3], ["ethiopia", 3], ["fiji", 3],
    ["georgia", 3], ["guatemala", 3], ["haiti", 3], ["honduras", 3],
    ["jordan", 3], ["kazakhstan", 3], ["kuwait", 3], ["kyrgyzstan", 3],
    ["latvia", 3], ["lebanon", 3], ["libya", 3], ["lithuania", 3],
    ["luxembourg", 3], ["madagascar", 3], ["malawi", 3], ["maldives", 3],
    ["mali", 3], ["malta", 3], ["mongolia", 3], ["mozambique", 3]
  ];

  var CATEGORIES = {
    fruits: {
      id: "fruits",
      name: "Fruits",
      singular: "fruit",
      emoji: "🍎",
      words: RAW_FRUITS
    },
    countries: {
      id: "countries",
      name: "Countries",
      singular: "country",
      emoji: "🌍",
      words: RAW_COUNTRIES
    }
  };

  var RAW_BANK = RAW_FRUITS;

  // -----------------------------------------------------------------------
  // Seedable RNG — mulberry32
  // -----------------------------------------------------------------------
  function mulberry32(seed) {
    var state = seed | 0;
    return {
      /** Returns a float in [0, 1). */
      random: function () {
        state = (state + 0x6d2b79f5) | 0;
        var t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      /** Pick a random element from arr. */
      choice: function (arr) {
        return arr[Math.floor(this.random() * arr.length)];
      }
    };
  }

  // -----------------------------------------------------------------------
  // 2. WORD (fingerprint)
  // -----------------------------------------------------------------------
  function makeWord(name, tier, rank) {
    var length = name.length;
    var initial = name[0];
    var ending = name[name.length - 1];
    var startsVowel = VOWELS.indexOf(initial) !== -1;
    var endsVowel = VOWELS.indexOf(ending) !== -1;
    var vowelCount = 0;
    for (var i = 0; i < length; i++) {
      if (VOWELS.indexOf(name[i]) !== -1) vowelCount++;
    }
    var hasDouble = false;
    for (var i = 0; i < length - 1; i++) {
      if (name[i] === name[i + 1]) { hasDouble = true; break; }
    }
    var hasRepeat = false;
    for (var i = 0; i < length && !hasRepeat; i++) {
      for (var j = i + 1; j < length; j++) {
        if (name[i] === name[j]) { hasRepeat = true; break; }
      }
    }
    return {
      name: name,
      tier: tier,
      rank: rank,
      length: length,
      initial: initial,
      ending: ending,
      startsVowel: startsVowel,
      endsVowel: endsVowel,
      vowelCount: vowelCount,
      hasDouble: hasDouble,
      hasRepeat: hasRepeat
    };
  }

  function buildBank(category) {
    var catId = category || "fruits";
    var cat = CATEGORIES[catId] || CATEGORIES.fruits;
    var raw = cat.words;
    var bank = [];
    for (var i = 0; i < raw.length; i++) {
      bank.push(makeWord(raw[i][0], raw[i][1], i));
    }
    return bank;
  }

  function getCategories() {
    var list = [];
    for (var k in CATEGORIES) {
      if (CATEGORIES.hasOwnProperty(k)) {
        list.push({
          id: CATEGORIES[k].id,
          name: CATEGORIES[k].name,
          singular: CATEGORIES[k].singular,
          emoji: CATEGORIES[k].emoji,
          count: CATEGORIES[k].words.length
        });
      }
    }
    return list;
  }

  // -----------------------------------------------------------------------
  // 3. QUESTIONS
  // -----------------------------------------------------------------------
  function makeQuestion(bucket, kind, param, text) {
    return { bucket: bucket, kind: kind, param: param, text: text };
  }

  function evaluate(q, w) {
    var k = q.kind;
    if (k === "len_ge")       return w.length >= q.param;
    if (k === "len_eq")       return w.length === q.param;
    if (k === "starts_vowel") return w.startsVowel;
    if (k === "ends_vowel")   return w.endsVowel;
    if (k === "vowels_ge")    return w.vowelCount >= q.param;
    if (k === "double")       return w.hasDouble;
    if (k === "repeat")       return w.hasRepeat;
    if (k === "contains")     return w.name.indexOf(q.param) !== -1;
    if (k === "initial_in")   return q.param.indexOf(w.initial) !== -1;
    return false;
  }

  function lettersPhrase(letters) {
    var up = [];
    for (var i = 0; i < letters.length; i++) up.push(letters[i].toUpperCase());
    if (up.length === 1) return up[0];
    if (up.length === 2) return up[0] + " or " + up[1];
    return up.slice(0, -1).join(", ") + ", or " + up[up.length - 1];
  }

  function sortedUnique(arr) {
    var s = arr.slice().sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; });
    var out = [];
    for (var i = 0; i < s.length; i++) {
      if (i === 0 || s[i] !== s[i - 1]) out.push(s[i]);
    }
    return out;
  }

  function sortedUniqueNum(arr) {
    var s = arr.slice().sort(function (a, b) { return a - b; });
    var out = [];
    for (var i = 0; i < s.length; i++) {
      if (i === 0 || s[i] !== s[i - 1]) out.push(s[i]);
    }
    return out;
  }

  function generateQuestions(pool, allowed, snipe) {
    var qs = [];
    var i, j, L, k;

    if (allowed.indexOf(LENGTH) !== -1) {
      var lens = sortedUniqueNum(pool.map(function (w) { return w.length; }));
      for (i = 0; i < lens.length; i++) {
        L = lens[i];
        if (L > lens[0]) {
          qs.push(makeQuestion(LENGTH, "len_ge", L,
            "Does your word have " + L + " or more letters?"));
        }
        qs.push(makeQuestion(LENGTH, "len_eq", L,
          "Does your word have exactly " + L + " letters?"));
      }
    }

    if (allowed.indexOf(VOWEL) !== -1) {
      qs.push(makeQuestion(VOWEL, "starts_vowel", 0, "Does your word start with a vowel?"));
      qs.push(makeQuestion(VOWEL, "ends_vowel", 0, "Does your word end with a vowel?"));
      var vcs = sortedUniqueNum(pool.map(function (w) { return w.vowelCount; }));
      for (i = 0; i < vcs.length; i++) {
        k = vcs[i];
        if (k > vcs[0]) {
          qs.push(makeQuestion(VOWEL, "vowels_ge", k,
            "Does your word contain at least " + k + " vowels?"));
        }
      }
    }

    if (allowed.indexOf(LETTER) !== -1) {
      qs.push(makeQuestion(LETTER, "double", 0,
        "Does it contain back-to-back double letters (like 'pp' or 'rr')?"));
      qs.push(makeQuestion(LETTER, "repeat", 0,
        "Does any letter appear more than once in your word?"));
      var allChars = "";
      for (i = 0; i < pool.length; i++) allChars += pool[i].name;
      var alphabet = sortedUnique(allChars.split(""));
      for (i = 0; i < alphabet.length; i++) {
        var c = alphabet[i];
        qs.push(makeQuestion(LETTER, "contains", c,
          "Does your word contain the letter '" + c.toUpperCase() + "'?"));
      }
    }

    if (allowed.indexOf(POSITIONAL) !== -1) {
      if (snipe !== null) {
        qs.push(makeQuestion(POSITIONAL, "initial_in", snipe,
          "Does your word start with " + snipe.toUpperCase() + "?"));
      } else {
        var active = sortedUnique(pool.map(function (w) { return w.initial; }));
        var maxSize = Math.min(active.length - 1, 5);
        for (var size = 2; size <= maxSize; size++) {
          for (i = 0; i <= active.length - size; i++) {
            var group = "";
            for (j = i; j < i + size; j++) group += active[j];
            qs.push(makeQuestion(POSITIONAL, "initial_in", group,
              "Does your word start with " + lettersPhrase(group) + "?"));
          }
        }
      }
    }

    return qs;
  }

  // -----------------------------------------------------------------------
  // 4. SCORING
  // -----------------------------------------------------------------------
  function splitQuality(yes, no) {
    var p = Math.min(yes, no) / (yes + no);
    if (p >= 0.45 - EPS) return 1.00;
    if (p >= 0.38 - EPS) return 0.85;
    if (p >= 0.30 - EPS) return 0.65;
    if (p >= 0.25 - EPS) return 0.30;
    return 0.00;
  }

  function tierSeparation(yesWords, noWords) {
    var t1Yes = 0, t1No = 0;
    for (var i = 0; i < yesWords.length; i++) { if (yesWords[i].tier === 1) t1Yes++; }
    for (var i = 0; i < noWords.length; i++) { if (noWords[i].tier === 1) t1No++; }
    var total = t1Yes + t1No;
    if (total < 2) return 1.00;
    if (t1Yes === 0 || t1No === 0) return 0.85;
    if (Math.min(t1Yes, t1No) >= Math.floor(total / 2)) return 1.20;
    return 1.00;
  }

  function cooldownMultiplier(bucket, history) {
    if (history.length >= 1 && history[history.length - 1] === bucket) return 0.25;
    if (history.length >= 2 && history[history.length - 2] === bucket) return 0.70;
    return 1.00;
  }

  function urgencyFactor(bucket, history, attempt, n) {
    var crunchStart = MAX_ATTEMPTS - 2;  // was hardcoded 6 in Python (for MAX=8)
    var crunchEnd   = MAX_ATTEMPTS - 1;  // was hardcoded 7
    var crunch = (attempt >= crunchStart && attempt <= crunchEnd) && n >= 4;
    if (crunch && history.length >= 1 && history[history.length - 1] === bucket) {
      return 0.85 / 0.25;
    }
    return 1.00;
  }

  // -----------------------------------------------------------------------
  // 5. PHASES & MOVE SELECTION
  // -----------------------------------------------------------------------
  function phaseOf(n) {
    if (n >= 25) return "MACRO_CHOP";
    if (n >= 13) return "VARIETY";
    if (n >= 5)  return "CLUSTER";
    return "ENDGAME";
  }

  function findSnipeLetter(pool) {
    var n = pool.length;
    if (n < 4 || n > 12) return null;
    var counts = {};
    for (var i = 0; i < n; i++) {
      var init = pool[i].initial;
      counts[init] = (counts[init] || 0) + 1;
    }
    var best = null;
    var bestGap = 9.0;
    var letters = Object.keys(counts).sort();
    for (var i = 0; i < letters.length; i++) {
      var letter = letters[i];
      var share = counts[letter] / n;
      if (share >= 0.30 - EPS && share <= 0.55 + EPS) {
        var gap = Math.abs(share - 0.5);
        if (gap < bestGap) {
          best = letter;
          bestGap = gap;
        }
      }
    }
    return best;
  }

  function bestGuess(pool) {
    var bg = pool[0];
    for (var i = 1; i < pool.length; i++) {
      var w = pool[i];
      if (w.tier < bg.tier || (w.tier === bg.tier && w.rank < bg.rank)) {
        bg = w;
      }
    }
    return bg;
  }

  function chooseMove(pool, history, attempt, rng) {
    var n = pool.length;
    var phase = phaseOf(n);
    var attemptsLeft = MAX_ATTEMPTS - attempt + 1;

    // --- hard rules ---
    if (n === 1) {
      return { kind: "guess", payload: pool[0], reason: "only one survivor" };
    }
    if (attemptsLeft === 1) {
      return { kind: "guess", payload: bestGuess(pool), reason: "last attempt, must gamble" };
    }

    // --- Phase 4: Free-Roll Gamble ---
    if (n >= 2 && n <= 4) {
      var hasTier1 = false;
      for (var i = 0; i < n; i++) { if (pool[i].tier === 1) { hasTier1 = true; break; } }
      if (hasTier1) {
        return { kind: "guess", payload: bestGuess(pool), reason: "free-roll: " + n + " left, Tier-1 present" };
      }
    }

    // --- Phases 1-3: generate + score ---
    var allowed;
    if (phase === "MACRO_CHOP") {
      allowed = [LENGTH, POSITIONAL, VOWEL];
    } else {
      allowed = [LENGTH, VOWEL, LETTER, POSITIONAL];
    }
    var snipe = findSnipeLetter(pool);

    var bestScore = 0.0;
    var bestList = [];
    var questions = generateQuestions(pool, allowed, snipe);

    for (var qi = 0; qi < questions.length; qi++) {
      var q = questions[qi];
      var yesWords = [];
      var noWords = [];
      for (var wi = 0; wi < pool.length; wi++) {
        if (evaluate(q, pool[wi])) {
          yesWords.push(pool[wi]);
        } else {
          noWords.push(pool[wi]);
        }
      }
      if (yesWords.length === 0 || noWords.length === 0) continue;
      var sq = splitQuality(yesWords.length, noWords.length);
      if (sq === 0.0) continue;
      var score = sq
        * tierSeparation(yesWords, noWords)
        * cooldownMultiplier(q.bucket, history)
        * urgencyFactor(q.bucket, history, attempt, n);
      if (score > bestScore + EPS) {
        bestScore = score;
        bestList = [{ q: q, yes: yesWords.length, no: noWords.length }];
      } else if (Math.abs(score - bestScore) <= EPS) {
        bestList.push({ q: q, yes: yesWords.length, no: noWords.length });
      }
    }

    if (bestList.length === 0) {
      return { kind: "guess", payload: bestGuess(pool), reason: "no viable split, guess instead" };
    }

    var pick = rng.choice(bestList);
    var reason = phase + " | " + pick.q.bucket + " | split " + pick.yes + "/" + pick.no + " | score " + bestScore.toFixed(2);
    if (snipe !== null && pick.q.kind === "initial_in") {
      reason += " | SNIPE";
    }
    return { kind: "ask", payload: pick.q, reason: reason };
  }

  // -----------------------------------------------------------------------
  // 6. SIMULATE & TEST
  // -----------------------------------------------------------------------
  function simulate(secretName, seed, category) {
    var catId = category;
    if (!catId) {
      catId = "fruits";
      for (var k in CATEGORIES) {
        var wList = CATEGORIES[k].words;
        for (var wi = 0; wi < wList.length; wi++) {
          if (wList[wi][0] === secretName) {
            catId = k;
            break;
          }
        }
      }
    }

    var bank = buildBank(catId);
    var secret = null;
    for (var i = 0; i < bank.length; i++) {
      if (bank[i].name === secretName) { secret = bank[i]; break; }
    }
    if (!secret) return { won: false, attempts: 0, log: ["Unknown word: " + secretName] };

    var rng = mulberry32(seed);
    var pool = bank.slice();
    var history = [];
    var log = [];

    for (var attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      var move = chooseMove(pool, history, attempt, rng);
      if (move.kind === "guess") {
        history.push(null);
        var correct = move.payload.name === secret.name;
        log.push("  #" + attempt + " GUESS " + padRight(move.payload.name, 15) +
          " -> " + (correct ? "YES" : "no") + "   [" + move.reason + "]");
        if (correct) return { won: true, attempts: attempt, log: log };
        pool = pool.filter(function (w) { return w.name !== move.payload.name; });
      } else {
        history.push(move.payload.bucket);
        var ans = evaluate(move.payload, secret);
        log.push("  #" + attempt + " ASK   " + move.payload.text +
          " -> " + (ans ? "YES" : "no") + "   [" + move.reason + "]");
        pool = pool.filter(function (w) { return evaluate(move.payload, w) === ans; });
      }
    }
    return { won: false, attempts: MAX_ATTEMPTS, log: log };
  }

  function padRight(s, n) {
    while (s.length < n) s += " ";
    return s;
  }

  function runCategorySimulation(catId) {
    var catInfo = CATEGORIES[catId] || CATEGORIES.fruits;
    var bank = buildBank(catId);
    var wins = 0;
    var total = 0;
    var worst = 0;
    var dist = {};

    console.log("=== Category: " + catInfo.name + " (" + bank.length + " words) ===");
    for (var i = 0; i < bank.length; i++) {
      var w = bank[i];
      var result = simulate(w.name, 42, catId);
      var tag = result.won ? "WON " : "LOST";
      console.log(padRight(w.name, 15) + " tier " + w.tier + "  " + tag + " in " + result.attempts);
      if (result.won) wins++;
      total += result.attempts;
      worst = Math.max(worst, result.attempts);
      dist[result.attempts] = (dist[result.attempts] || 0) + 1;
    }

    console.log("\n[" + catInfo.name + "] Win rate: " + wins + "/" + bank.length +
      " | avg attempts: " + (total / bank.length).toFixed(2) +
      " | worst: " + worst);

    var keys = Object.keys(dist).map(Number).sort(function (a, b) { return a - b; });
    var distStr = keys.map(function (k) { return "[" + k + ", " + dist[k] + "]"; }).join(", ");
    console.log("Attempts distribution: " + distStr + "\n");

    return { category: catId, wins: wins, total: bank.length, avg: total / bank.length, worst: worst, dist: dist };
  }

  function runAllSimulations(category) {
    if (category && CATEGORIES[category]) {
      return runCategorySimulation(category);
    }
    var res = {};
    for (var k in CATEGORIES) {
      if (CATEGORIES.hasOwnProperty(k)) {
        res[k] = runCategorySimulation(k);
      }
    }
    return res;
  }

  // -----------------------------------------------------------------------
  // Public API
  // -----------------------------------------------------------------------
  return {
    MAX_ATTEMPTS: MAX_ATTEMPTS,
    CATEGORIES: CATEGORIES,
    getCategories: getCategories,
    buildBank: buildBank,
    evaluate: evaluate,
    generateQuestions: generateQuestions,
    splitQuality: splitQuality,
    tierSeparation: tierSeparation,
    cooldownMultiplier: cooldownMultiplier,
    urgencyFactor: urgencyFactor,
    phaseOf: phaseOf,
    findSnipeLetter: findSnipeLetter,
    bestGuess: bestGuess,
    chooseMove: chooseMove,
    simulate: simulate,
    runAllSimulations: runAllSimulations,
    mulberry32: mulberry32,
    lettersPhrase: lettersPhrase,
    LENGTH: LENGTH,
    VOWEL: VOWEL,
    LETTER: LETTER,
    POSITIONAL: POSITIONAL
  };

})();

// Make runAllSimulations available at top level for console use
var runAllSimulations = Engine.runAllSimulations;
