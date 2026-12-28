// ai.cpp  -- AI move selection, question generation, and scoring.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
// Every turn it either guesses a word or asks the best-scoring yes/no question.
// Question score = Split_Quality x Tier_Separation x Cooldown x Urgency.
#include "ai.h"
#include "ai_config.h"
#include "wordbank.h"
#include <random>
#include <ctime>
#include <cstdio>
#include <cmath>

bool   aiIsGuess    = false;
string aiText       = "";
int    aiGuessIndex = -1;
string aiReason     = "";

static const double EPS = 1e-9;

// Pick randomly among questions scoring within this fraction of the top score (0.0 = exact ties only).
static const double VARIETY_BAND = 0.20;

// Maximum width of first-letter groups when 25+ candidates remain.
static const int WIDE_GROUP_MAX = 13;

// Question buckets (NO_BUCKET marks a guess turn in the bucket history).
static const int NO_BUCKET  = -1;
static const int LENGTH     = 0;
static const int VOWEL      = 1;
static const int LETTER     = 2;
static const int POSITIONAL = 3;
static const char* BUCKET_NAMES[4] = { "LENGTH", "VOWEL_STRUCTURE", "LETTER_PATTERN", "POSITIONAL" };

// Question kinds (what the question checks).
enum Kind { LEN_GE, LEN_EQ, STARTS_VOWEL, ENDS_VOWEL, VOWELS_GE, DOUBLE, REPEAT, CONTAINS, INITIAL_IN };

// A word plus its automatically computed spelling fingerprint.
struct Word {
    string name;
    int    tier;
    int    rank;        // position in the data file = popularity order
    int    length;
    char   initial;
    bool   startsVowel;
    bool   endsVowel;
    int    vowelCount;
    bool   hasDouble;
    bool   hasRepeat;
};

// One yes/no question: which bucket, what it checks, its parameter, and its sentence.
struct Question {
    int    bucket;
    int    kind;
    int    number;      // for LEN_GE, LEN_EQ, VOWELS_GE
    string letters;     // for CONTAINS (one letter) and INITIAL_IN (a group of letters)
    string text;
};

// A question that tied for the best score, with its yes/no split.
struct Choice {
    int question;
    int yes;
    int no;
};

static Word     words[MAX_WORDS];
static int      wordTotal = 0;
static Question questions[MAX_QUESTIONS];
static int      questionCount = 0;
static Choice   bestChoices[MAX_QUESTIONS];
static double   questionScores[MAX_QUESTIONS];   // score of each generated question this turn
static int      questionYes[MAX_QUESTIONS];      // how many survivors answer YES to it
static int      questionNo[MAX_QUESTIONS];       // how many answer NO
static Question currentQuestion;

static int  bucketHistory[MAX_ATTEMPTS + 2];   // bucket used on each finished turn
static int  historySize = 0;

static std::mt19937 rng((unsigned int)time(0));
static std::mt19937::result_type turnDraw[MAX_ATTEMPTS + 2]; // random number used on each turn
static bool turnHasDraw[MAX_ATTEMPTS + 2];

// ---------------------------------------------------------------- setup

// Build one Word with its fingerprint.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static Word makeWord(string name, int tier, int rank) {
    Word w;
    w.name        = name;
    w.tier        = tier;
    w.rank        = rank;
    w.length      = (int)name.length();
    w.initial     = name[0];
    w.startsVowel = isVowel(name[0]);
    w.endsVowel   = isVowel(name[name.length() - 1]);
    w.vowelCount  = countVowels(name);
    w.hasDouble   = hasDoubleLetters(name);
    w.hasRepeat   = hasRepeatingLetters(name);
    return w;
}

// Copy the word bank into the AI's own fingerprint table.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
void aiInit(string names[], int tiers[], int count) {
    wordTotal = count;
    for (int i = 0; i < count; i++) words[i] = makeWord(names[i], tiers[i], i);
}

// Restart the random generator with a fixed seed (for --seed and --sim).
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
void aiSeed(unsigned int seed) {
    rng.seed(seed);
}

// Forget the previous game: history and stored random draws.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
void aiStartGame() {
    historySize = 0;
    for (int i = 0; i < MAX_ATTEMPTS + 2; i++) turnHasDraw[i] = false;
}

// ---------------------------------------------------------------- questions

// Does word w answer YES to question q?
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static bool evaluate(const Question& q, const Word& w) {
    switch (q.kind) {
        case LEN_GE:       return w.length >= q.number;
        case LEN_EQ:       return w.length == q.number;
        case STARTS_VOWEL: return w.startsVowel;
        case ENDS_VOWEL:   return w.endsVowel;
        case VOWELS_GE:    return w.vowelCount >= q.number;
        case DOUBLE:       return w.hasDouble;
        case REPEAT:       return w.hasRepeat;
        case CONTAINS:     return w.name.find(q.letters[0]) != string::npos;
        case INITIAL_IN:   return q.letters.find(w.initial) != string::npos;
    }
    return false;
}

// One uppercase letter as a string.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static string upper(char c) {
    return string(1, (char)(c - 'a' + 'A'));
}

// "abc" -> "A, B, or C"   "ab" -> "A or B"   "a" -> "A"
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static string lettersPhrase(string letters) {
    int n = (int)letters.length();
    if (n == 1) return upper(letters[0]);
    if (n == 2) return upper(letters[0]) + " or " + upper(letters[1]);
    string text = "";
    for (int i = 0; i < n - 1; i++) text += upper(letters[i]) + ", ";
    return text + "or " + upper(letters[n - 1]);
}

// "L,M,N,O,P,Q,R,S" -- every uppercase letter from first to last, separated by commas.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static string rangeLettersList(char first, char last) {
    string list = "";
    for (char c = first; c <= last; c++) {
        if (c > first) list += ",";
        list += upper(c);
    }
    return list;
}

// Question text for a first-letter group: "A, B, or C?" for small groups,
// "L-S (L,M,N,O,P,Q,R,S)?" for wide ranges so the player never has to count the alphabet.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static string startsWithText(string group) {
    if (group.length() <= 5) return "Does your word start with " + lettersPhrase(group) + "?";
    char first = group[0];
    char last = group[group.length() - 1];
    return "Does your word start with " + upper(first) + "-" + upper(last) +
           " (" + rangeLettersList(first, last) + ")?";
}

// Every letter from 'first' to 'last' ("a".."d" -> "abcd"), matching "from A to D?".
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static string letterSpan(char first, char last) {
    string span = "";
    for (char c = first; c <= last; c++) span += c;
    return span;
}

// Append one question to the list (silently ignored if the list is full).
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static void addQuestion(int bucket, int kind, int number, string letters, string text) {
    if (questionCount >= MAX_QUESTIONS) return;
    Question q;
    q.bucket  = bucket;
    q.kind    = kind;
    q.number  = number;
    q.letters = letters;
    q.text    = text;
    questions[questionCount] = q;
    questionCount++;
}

// Sorted list of the distinct values in values[0..n-1]. Returns how many.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static int sortedUnique(int values[], int n, int out[]) {
    int count = 0;
    for (int i = 0; i < n; i++) {
        int j = count - 1;
        bool known = false;
        for (int k = 0; k < count; k++) if (out[k] == values[i]) known = true;
        if (known) continue;
        while (j >= 0 && out[j] > values[i]) { out[j + 1] = out[j]; j--; }
        out[j + 1] = values[i];
        count++;
    }
    return count;
}

// LENGTH bucket: "N or more letters?" (above the shortest) and "exactly N letters?".
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static void addLengthQuestions(int pool[], int n) {
    int values[MAX_WORDS], lens[MAX_WORDS];
    for (int i = 0; i < n; i++) values[i] = words[pool[i]].length;
    int count = sortedUnique(values, n, lens);
    for (int i = 0; i < count; i++) {
        string num = to_string(lens[i]);
        if (lens[i] > lens[0])
            addQuestion(LENGTH, LEN_GE, lens[i], "", "Does your word have " + num + " or more letters?");
        addQuestion(LENGTH, LEN_EQ, lens[i], "", "Does your word have exactly " + num + " letters?");
    }
}

// VOWEL bucket: starts/ends with a vowel, "at least N vowels?".
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static void addVowelQuestions(int pool[], int n) {
    addQuestion(VOWEL, STARTS_VOWEL, 0, "", "Does your word start with a vowel?");
    addQuestion(VOWEL, ENDS_VOWEL, 0, "", "Does your word end with a vowel?");
    int values[MAX_WORDS], counts[MAX_WORDS];
    for (int i = 0; i < n; i++) values[i] = words[pool[i]].vowelCount;
    int count = sortedUnique(values, n, counts);
    for (int i = 1; i < count; i++)
        addQuestion(VOWEL, VOWELS_GE, counts[i], "",
                    "Does your word contain at least " + to_string(counts[i]) + " vowels?");
}

// LETTER bucket: double letters, repeated letters, and "contains X?" for letters in the pool.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static void addLetterQuestions(int pool[], int n) {
    addQuestion(LETTER, DOUBLE, 0, "",
                "Does it contain back-to-back double letters (like 'pp' or 'rr')?");
    addQuestion(LETTER, REPEAT, 0, "", "Does any letter appear more than once in your word?");
    bool present[26] = { false };
    for (int i = 0; i < n; i++) {
        const string& name = words[pool[i]].name;
        for (int k = 0; k < (int)name.length(); k++) present[name[k] - 'a'] = true;
    }
    for (int c = 0; c < 26; c++) {
        if (!present[c]) continue;
        char letter = (char)('a' + c);
        addQuestion(LETTER, CONTAINS, 0, string(1, letter),
                    "Does your word contain the letter '" + upper(letter) + "'?");
    }
}

// POSITIONAL bucket: the snipe letter, or groups of neighbouring active initials (2..5 letters,
// or up to WIDE_GROUP_MAX when 25+ candidates remain and wide-range questions are enabled).
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static void addPositionalQuestions(int pool[], int n, char snipe) {
    if (snipe != 0) {
        addQuestion(POSITIONAL, INITIAL_IN, 0, string(1, snipe),
                    "Does your word start with " + upper(snipe) + "?");
        return;
    }
    bool live[26] = { false };
    for (int i = 0; i < n; i++) live[words[pool[i]].initial - 'a'] = true;
    string active = "";   // dead-letter awareness: only initials that still have survivors
    for (int c = 0; c < 26; c++) if (live[c]) active += (char)('a' + c);
    int count = (int)active.length();
    int smallMax = count - 1 < 5 ? count - 1 : 5;
    for (int size = 2; size <= smallMax; size++) {
        for (int i = 0; i + size <= count; i++) {
            string group = active.substr(i, size);
            addQuestion(POSITIONAL, INITIAL_IN, 0, group, startsWithText(group));
        }
    }
    if (kWideRangeQuestion) {
        int limit = n >= 25 ? WIDE_GROUP_MAX : 5;
        int maxSize = count - 1 < limit ? count - 1 : limit;
        for (int size = 6; size <= maxSize; size++) {
            for (int i = 0; i + size <= count; i++) {
                string group = active.substr(i, size);
                char first = group[0];
                char last = group[size - 1];
                if (last - first + 1 > 16) continue;
                addQuestion(POSITIONAL, INITIAL_IN, 0, letterSpan(first, last), startsWithText(group));
            }
        }
    }
}

// Generate all valid candidate questions for the surviving pool.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static void generateQuestions(int pool[], int n, bool allowLetter, char snipe) {
    questionCount = 0;
    addLengthQuestions(pool, n);
    addVowelQuestions(pool, n);
    if (allowLetter) addLetterQuestions(pool, n);
    addPositionalQuestions(pool, n, snipe);
}

// ---------------------------------------------------------------- scoring

// How evenly a question splits the pool (0 = useless).
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static double splitQuality(int yes, int no) {
    double p = (yes < no ? yes : no) / (double)(yes + no);
    if (p >= 0.45 - EPS) return 1.00;
    if (p >= 0.38 - EPS) return 0.85;
    if (p >= 0.30 - EPS) return 0.65;
    if (p >= 0.25 - EPS) return 0.30;
    return 0.00;
}

// Reward questions that split the Tier-1 (most picked) words across both answers.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static double tierSeparation(int t1Yes, int t1No) {
    int total = t1Yes + t1No;
    if (total < 2) return 1.00;
    if (t1Yes == 0 || t1No == 0) return 0.85;
    int smaller = t1Yes < t1No ? t1Yes : t1No;
    if (smaller >= total / 2) return 1.20;
    return 1.00;
}

// Penalise asking from the same bucket as the last turn (or the one before).
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static double cooldownMultiplier(int bucket) {
    if (historySize >= 1 && bucketHistory[historySize - 1] == bucket) return 0.25;
    if (historySize >= 2 && bucketHistory[historySize - 2] == bucket) return 0.70;
    return 1.00;
}

// Crunch time (attempts MAX-2 .. MAX-1, 4+ survivors) softens the 0.25 penalty to 0.85.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static double urgencyFactor(int bucket, int attempt, int n) {
    bool crunch = attempt >= MAX_ATTEMPTS - 2 && attempt <= MAX_ATTEMPTS - 1 && n >= 4;
    if (crunch && historySize >= 1 && bucketHistory[historySize - 1] == bucket) return 0.85 / 0.25;
    return 1.00;
}

// Score one question; also returns its yes/no split. 0 = not usable.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static double scoreQuestion(const Question& q, int pool[], int n, int attempt, int& yes, int& no) {
    int t1Yes = 0, t1No = 0;
    yes = 0;
    no = 0;
    for (int i = 0; i < n; i++) {
        const Word& w = words[pool[i]];
        bool answer = evaluate(q, w);
        if (answer) yes++; else no++;
        if (w.tier == 1 && answer) t1Yes++;
        if (w.tier == 1 && !answer) t1No++;
    }
    if (yes == 0 || no == 0) return 0.0;
    double sq = splitQuality(yes, no);
    if (sq == 0.0) return 0.0;
    return sq * tierSeparation(t1Yes, t1No) * cooldownMultiplier(q.bucket)
              * urgencyFactor(q.bucket, attempt, n);
}

// ---------------------------------------------------------------- phases and moves

// Phase label for a pool size (used for gating and in the reason text).
static const char* phaseOf(int n) {
    if (n >= 25) return "MACRO_CHOP";
    if (n >= 13) return "VARIETY";
    if (n >= 5)  return "CLUSTER";
    return "ENDGAME";
}

// Single-Initial Snipe: with 4-12 survivors, an initial holding 30%-55% of them. 0 = none.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static char findSnipeLetter(int pool[], int n) {
    if (n < 4 || n > 12) return 0;
    int counts[26] = { 0 };
    for (int i = 0; i < n; i++) counts[words[pool[i]].initial - 'a']++;
    char best = 0;
    double bestGap = 9.0;
    for (int c = 0; c < 26; c++) {
        if (counts[c] == 0) continue;
        double share = counts[c] / (double)n;
        if (share >= 0.30 - EPS && share <= 0.55 + EPS) {
            double gap = std::fabs(share - 0.5);
            if (gap < bestGap) { best = (char)('a' + c); bestGap = gap; }
        }
    }
    return best;
}

// Highest-priority word: lowest tier, then most popular (lowest rank).
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static int bestGuess(int pool[], int n) {
    int best = pool[0];
    for (int i = 1; i < n; i++) {
        const Word& w = words[pool[i]];
        const Word& b = words[best];
        if (w.tier < b.tier || (w.tier == b.tier && w.rank < b.rank)) best = pool[i];
    }
    return best;
}

// True if any survivor is Tier 1.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static bool hasTierOne(int pool[], int n) {
    for (int i = 0; i < n; i++) if (words[pool[i]].tier == 1) return true;
    return false;
}

// The random number for this turn. Stored per turn, so an undone turn repeats its move.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static unsigned int turnRandom(int attempt) {
    if (attempt < 0 || attempt >= MAX_ATTEMPTS + 2) return (unsigned int)rng();
    if (!turnHasDraw[attempt]) {
        turnDraw[attempt] = rng();
        turnHasDraw[attempt] = true;
    }
    return (unsigned int)turnDraw[attempt];
}

// Pick one of bestChoices[0..count-1]. When VARIETY_BAND is 0, break ties directly;
// otherwise pick a random bucket first, then a random question within that bucket.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static int pickChoice(int count, int attempt) {
    unsigned int draw = turnRandom(attempt);
    if (VARIETY_BAND == 0.0) return (int)(draw % (unsigned int)count);

    int perBucket[4] = { 0, 0, 0, 0 };
    for (int i = 0; i < count; i++) perBucket[questions[bestChoices[i].question].bucket]++;
    int bucketsUsed = 0;
    for (int b = 0; b < 4; b++) if (perBucket[b] > 0) bucketsUsed++;

    int bucketPick = (int)(draw % (unsigned int)bucketsUsed);
    int bucket = 0;
    for (int b = 0; b < 4; b++) {
        if (perBucket[b] == 0) continue;
        if (bucketPick == 0) { bucket = b; break; }
        bucketPick--;
    }

    int questionPick = (int)((draw / (unsigned int)bucketsUsed) % (unsigned int)perBucket[bucket]);
    for (int i = 0; i < count; i++) {
        if (questions[bestChoices[i].question].bucket != bucket) continue;
        if (questionPick == 0) return i;
        questionPick--;
    }
    return 0;
}

// Make the current move a guess.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static void setGuess(int wordIndex, string reason) {
    aiIsGuess    = true;
    aiGuessIndex = wordIndex;
    aiText       = words[wordIndex].name;
    aiReason     = reason;
}

// Make the current move a question.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static void setQuestion(const Question& q, string reason) {
    aiIsGuess       = false;
    aiGuessIndex    = -1;
    currentQuestion = q;
    aiText          = q.text;
    aiReason        = reason;
}

// Score every question; fill bestChoices with every question scoring at least
// (1 - VARIETY_BAND) x the top score. Returns how many. (Band 0 = exact ties only.)
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
static int findBestQuestions(int pool[], int n, int attempt, double& bestScore) {
    bestScore = 0.0;
    for (int i = 0; i < questionCount; i++) {
        questionScores[i] = scoreQuestion(questions[i], pool, n, attempt,
                                          questionYes[i], questionNo[i]);
        if (questionScores[i] > bestScore) bestScore = questionScores[i];
    }
    if (bestScore == 0.0) return 0;
    int left = MAX_ATTEMPTS - attempt + 1;
    bool tight = (left <= 2) || (left <= 8 && n > (1 << (left - 2)));
    double band = tight ? 0.0 : VARIETY_BAND;
    double cutoff = bestScore * (1.0 - band) - EPS;
    int count = 0;
    for (int i = 0; i < questionCount; i++) {
        if (questionScores[i] == 0.0 || questionScores[i] < cutoff) continue;
        bestChoices[count].question = i;
        bestChoices[count].yes = questionYes[i];
        bestChoices[count].no = questionNo[i];
        count++;
    }
    return count;
}

// The core decision: hard rules, free-roll gamble, then the best-scoring question.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
void aiNextMove(int pool[], int poolSize, int attempt) {
    int n = poolSize;
    int attemptsLeft = MAX_ATTEMPTS - attempt + 1;
    if (n <= 0) { aiIsGuess = false; aiText = ""; aiReason = "empty pool"; return; }

    if (n == 1) { setGuess(pool[0], "only one survivor"); return; }
    if (attemptsLeft == 1) { setGuess(bestGuess(pool, n), "last attempt, must gamble"); return; }
    if (n >= 2 && n <= 4 && hasTierOne(pool, n)) {
        setGuess(bestGuess(pool, n), "free-roll: " + to_string(n) + " left, Tier-1 present");
        return;
    }

    const char* phase = phaseOf(n);
    bool allowLetter = string(phase) != "MACRO_CHOP";
    char snipe = findSnipeLetter(pool, n);
    generateQuestions(pool, n, allowLetter, snipe);

    double bestScore;
    int count = findBestQuestions(pool, n, attempt, bestScore);
    if (count == 0) { setGuess(bestGuess(pool, n), "no viable split, guess instead"); return; }

    Choice pick = bestChoices[pickChoice(count, attempt)];
    const Question& q = questions[pick.question];
    char reason[200];
    snprintf(reason, sizeof(reason), "%s | %s | split %d/%d | score %.2f (best %.2f, %d options)",
             phase, BUCKET_NAMES[q.bucket], pick.yes, pick.no, questionScores[pick.question],
             bestScore, count);
    string text = reason;
    if (snipe != 0 && q.kind == INITIAL_IN) text += " | SNIPE";
    setQuestion(q, text);
}

// ---------------------------------------------------------------- turn bookkeeping

// Would this word answer YES to the current question (or is it the guessed word)?
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
bool aiAnswerFor(int wordIndex) {
    if (aiIsGuess) return wordIndex == aiGuessIndex;
    return evaluate(currentQuestion, words[wordIndex]);
}

// Remember which bucket this finished turn used (guesses use NO_BUCKET).
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
void aiRecordTurn() {
    if (historySize >= MAX_ATTEMPTS + 2) return;
    bucketHistory[historySize] = aiIsGuess ? NO_BUCKET : currentQuestion.bucket;
    historySize++;
}

// Undo: forget the last recorded bucket.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
void aiUndoTurn() {
    if (historySize > 0) historySize--;
}

// Play one game against a perfect player thinking of secretIndex.
// Author: MUHAMAD ZAID IZZUDDIN BIN NAZRI (B152610366)
int aiSimulateGame(int secretIndex) {
    int pool[MAX_WORDS];
    int size = wordTotal;
    for (int i = 0; i < size; i++) pool[i] = i;
    aiStartGame();
    for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        aiNextMove(pool, size, attempt);
        if (aiIsGuess && aiGuessIndex == secretIndex) return attempt;
        bool answer = aiAnswerFor(secretIndex);
        int kept = 0;
        for (int i = 0; i < size; i++) {
            if (aiAnswerFor(pool[i]) == answer) { pool[kept] = pool[i]; kept++; }
        }
        size = kept;
        aiRecordTurn();
    }
    return -1;
}
