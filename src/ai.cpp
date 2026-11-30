// ai.cpp  (owner: Member 1) -- DUMMY AI for week 1.
// Asks a fixed list of questions, then guesses the first word left.
// It follows ai.h exactly, so the real AI can replace this file with no other changes.
#include "ai.h"

bool   aiIsGuess    = false;
string aiText       = "";
int    aiGuessIndex = -1;
string aiReason     = "";

static string names[MAX_WORDS];     // the AI's own copy of the words
static int    total       = 0;
static int    questionNo  = 0;      // which fixed question is next
static int    turnCount   = 0;      // finished turns this game
static bool   wasAsk[MAX_ATTEMPTS + 2];

const int FIXED_QUESTIONS = 6;

static bool isVowelChar(char c) {
    return c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u';
}

static string questionText(int q) {
    if (q == 0) return "Does your word have 6 or more letters?";
    if (q == 1) return "Does your word contain the letter E?";
    if (q == 2) return "Does your word end with a vowel?";
    if (q == 3) return "Does your word contain the letter A?";
    if (q == 4) return "Does your word start with a vowel?";
    return "Does your word contain the letter R?";
}

static bool evalQuestion(int q, string w) {
    if (q == 0) return w.length() >= 6;
    if (q == 1) return w.find('e') != string::npos;
    if (q == 2) return isVowelChar(w[w.length() - 1]);
    if (q == 3) return w.find('a') != string::npos;
    if (q == 4) return isVowelChar(w[0]);
    return w.find('r') != string::npos;
}

void aiInit(string n[], int tiers[], int count) {
    (void)tiers;
    total = count;
    for (int i = 0; i < count; i++) names[i] = n[i];
}

void aiStartGame() {
    questionNo = 0;
    turnCount  = 0;
}

void aiNextMove(int pool[], int poolSize, int attempt) {
    (void)attempt;
    if (poolSize <= 2 || questionNo >= FIXED_QUESTIONS) {
        aiIsGuess    = true;
        aiGuessIndex = pool[0];
        aiText       = names[pool[0]];
        aiReason     = "dummy: guess the first word left";
    } else {
        aiIsGuess    = false;
        aiGuessIndex = -1;
        aiText       = questionText(questionNo);
        aiReason     = "dummy: fixed question list";
    }
}

bool aiAnswerFor(int wordIndex) {
    return evalQuestion(questionNo, names[wordIndex]);
}

void aiRecordTurn() {
    wasAsk[turnCount] = !aiIsGuess;
    turnCount++;
    if (!aiIsGuess) questionNo++;
}

void aiUndoTurn() {
    if (turnCount > 0) {
        turnCount--;
        if (wasAsk[turnCount]) questionNo--;
    }
}
